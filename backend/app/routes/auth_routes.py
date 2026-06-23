from fastapi import APIRouter, Depends, HTTPException, status, Request
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User, ist_now
from app.auth import (
    hash_password, verify_password, create_access_token,
    get_current_user, require_admin
)
from app.services.log_service import log_action
from pydantic import BaseModel, field_validator
from typing import Optional, List
from datetime import datetime

router = APIRouter()

# ─── Schemas ─────────────────────────────────────────────────────────────────

class RegisterRequest(BaseModel):
    username:  str
    email:     str
    full_name: str
    password:  str
    role:      Optional[str] = "operator"

class UpdateUserRequest(BaseModel):
    full_name:    Optional[str]  = None
    email:        Optional[str]  = None
    role:         Optional[str]  = None
    is_active:    Optional[bool] = None
    password:     Optional[str]  = None
    can_suppress: Optional[bool] = None

class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password:     str

class UserResponse(BaseModel):
    id:           int
    username:     str
    email:        str
    full_name:    str
    role:         str
    is_active:    bool
    can_suppress: bool = False
    created_at:   Optional[datetime] = None

    class Config:
        from_attributes = True

    @field_validator('can_suppress', mode='before')
    @classmethod
    def default_can_suppress(cls, v):
        return bool(v) if v is not None else False


# ─── Public endpoints ─────────────────────────────────────────────────────────

@router.get("/auth/setup-status")
def setup_status(db: Session = Depends(get_db)):
    """Check if first-time setup is needed (no users in DB)."""
    total = db.query(User).count()
    return {"needs_setup": total == 0}


@router.post("/auth/register", response_model=UserResponse)
def register(req: RegisterRequest, db: Session = Depends(get_db)):
    """
    First user only — always becomes admin.
    After that, returns 403 — only admin can create users via /auth/users.
    """
    total_users = db.query(User).count()
    if total_users > 0:
        raise HTTPException(
            status_code = 403,
            detail      = "Registration is closed. Ask your admin to create an account."
        )
    if db.query(User).filter(User.username == req.username).first():
        raise HTTPException(status_code=400, detail="Username already exists")
    if db.query(User).filter(User.email == req.email).first():
        raise HTTPException(status_code=400, detail="Email already registered")

    user = User(
        username        = req.username,
        email           = req.email,
        full_name       = req.full_name,
        hashed_password = hash_password(req.password),
        role            = "admin",   # first user is always admin
        can_suppress    = True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    log_action(db, user.username, "admin", "first_admin_created", {
        "email": req.email
    })
    return user


@router.post("/auth/login")
def login(
    request:   Request,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db:        Session = Depends(get_db)
):
    user = db.query(User).filter(User.username == form_data.username).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code = status.HTTP_401_UNAUTHORIZED,
            detail      = "Incorrect username or password"
        )
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Account is disabled. Contact admin.")

    token = create_access_token({"sub": user.username})

    log_action(db, user.username, user.role, "login", {
        "ip": request.client.host
    }, user_id=user.id)

    return {
        "access_token": token,
        "token_type":   "bearer",
        "user": {
            "id":           user.id,
            "username":     user.username,
            "full_name":    user.full_name,
            "role":         user.role,
            "email":        user.email,
            "is_active":    user.is_active,
            "can_suppress": bool(user.can_suppress),
        }
    }


@router.get("/auth/me")
def get_me(current_user: User = Depends(get_current_user)):
    """Returns current user profile — always includes can_suppress as bool."""
    return {
        "id":           current_user.id,
        "username":     current_user.username,
        "email":        current_user.email,
        "full_name":    current_user.full_name,
        "role":         current_user.role,
        "is_active":    current_user.is_active,
        "can_suppress": bool(current_user.can_suppress),
        "created_at":   current_user.created_at,
    }


@router.post("/auth/change-password")
def change_password(
    req:          ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db:           Session = Depends(get_db)
):
    """Any authenticated user can change their own password."""
    if not verify_password(req.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code = 400,
            detail      = "Current password is incorrect"
        )
    if len(req.new_password) < 6:
        raise HTTPException(
            status_code = 400,
            detail      = "New password must be at least 6 characters"
        )

    current_user.hashed_password = hash_password(req.new_password)
    db.commit()

    log_action(db, current_user.username, current_user.role, "change_password", {
        "self_change": True
    }, user_id=current_user.id)

    return {"message": "Password changed successfully"}


# ─── Admin-only endpoints ─────────────────────────────────────────────────────

@router.get("/auth/users", response_model=List[UserResponse])
def get_users(
    admin: User = Depends(require_admin),
    db:    Session = Depends(get_db)
):
    """Admin only — list all users."""
    users = db.query(User).all()
    # Ensure can_suppress is never None
    for u in users:
        if u.can_suppress is None:
            u.can_suppress = False
    return users


@router.post("/auth/users", response_model=UserResponse)
def create_user(
    req:   RegisterRequest,
    admin: User = Depends(require_admin),
    db:    Session = Depends(get_db)
):
    """Admin only — create a new user with any role."""
    if db.query(User).filter(User.username == req.username).first():
        raise HTTPException(status_code=400, detail="Username already exists")
    if db.query(User).filter(User.email == req.email).first():
        raise HTTPException(status_code=400, detail="Email already registered")

    user = User(
        username        = req.username,
        email           = req.email,
        full_name       = req.full_name,
        hashed_password = hash_password(req.password),
        role            = req.role or "operator",
        can_suppress    = req.role == "admin",  # admins always can suppress
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    log_action(db, admin.username, "admin", "create_user", {
        "new_user": req.username, "role": req.role
    }, user_id=admin.id)
    return user


@router.patch("/auth/users/{user_id}", response_model=UserResponse)
def update_user(
    user_id: int,
    req:     UpdateUserRequest,
    admin:   User = Depends(require_admin),
    db:      Session = Depends(get_db)
):
    """Admin only — update user fields including role, status, password, suppress permission."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.id == admin.id and req.role and req.role != "admin":
        raise HTTPException(status_code=400, detail="Cannot demote your own account")

    changes = {}
    if req.full_name    is not None:
        user.full_name    = req.full_name
        changes["full_name"] = req.full_name
    if req.email        is not None:
        user.email        = req.email
        changes["email"] = req.email
    if req.role         is not None:
        user.role         = req.role
        changes["role"] = req.role
    if req.is_active    is not None:
        user.is_active    = req.is_active
        changes["is_active"] = req.is_active
    if req.can_suppress is not None:
        user.can_suppress = req.can_suppress
        changes["can_suppress"] = req.can_suppress
    if req.password     is not None:
        user.hashed_password = hash_password(req.password)
        changes["password"] = "changed"

    db.commit()
    db.refresh(user)

    log_action(db, admin.username, "admin", "update_user", {
        "target_user": user.username, "changes": changes
    }, user_id=admin.id)
    return user


@router.delete("/auth/users/{user_id}")
def delete_user(
    user_id: int,
    admin:   User = Depends(require_admin),
    db:      Session = Depends(get_db)
):
    """Admin only — delete a user. Cannot delete own account."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.id == admin.id:
        raise HTTPException(status_code=400, detail="Cannot delete your own account")

    log_action(db, admin.username, "admin", "delete_user", {
        "deleted_user": user.username, "deleted_role": user.role
    }, user_id=admin.id)

    db.delete(user)
    db.commit()
    return {"message": f"User '{user.username}' deleted successfully"}