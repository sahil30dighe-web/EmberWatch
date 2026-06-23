from fastapi import APIRouter, Depends
from app.auth import require_admin, require_operator_or_admin
from app.models import User
from app.services.ml_service import update_confidence_threshold
import json
import os

router = APIRouter()

SETTINGS_FILE = os.path.join(
    os.path.dirname(__file__), "..", "..", "settings.json"
)

def load_settings():
    if os.path.exists(SETTINGS_FILE):
        with open(SETTINGS_FILE, "r") as f:
            return json.load(f)
    return {
        "camera_url":           "http://192.0.0.4:8080/video",
        "confidence_threshold": 0.5,
        "auto_suppression":     True,
        "alert_notifications":  True,
        "predict_every":        3,
        "emergency_stop":       False,
    }

def save_settings(data: dict):
    with open(SETTINGS_FILE, "w") as f:
        json.dump(data, f, indent=2)

@router.get("/settings")
def get_settings(current_user: User = Depends(require_operator_or_admin)):
    """Both operators and admins can read settings."""
    return load_settings()

@router.post("/settings")
def update_settings(
    data:  dict,
    admin: User = Depends(require_admin)          # ✅ Admin only
):
    """Admin only — update system settings."""
    current = load_settings()
    current.update(data)
    save_settings(current)
    if "confidence_threshold" in data:
        update_confidence_threshold(data["confidence_threshold"])
    return {"message": "Settings saved!", "settings": current}

@router.post("/settings/emergency-stop")
def emergency_stop(admin: User = Depends(require_admin)):   # ✅ Admin only
    """Admin only — emergency stop all drone operations."""
    current = load_settings()
    current["emergency_stop"] = True
    current["auto_suppression"] = False
    save_settings(current)
    print("🚨 EMERGENCY STOP ACTIVATED")
    return {"message": "Emergency stop activated", "emergency_stop": True}

@router.post("/settings/emergency-resume")
def emergency_resume(admin: User = Depends(require_admin)): # ✅ Admin only
    """Admin only — resume after emergency stop."""
    current = load_settings()
    current["emergency_stop"] = False
    save_settings(current)
    print("✅ System resumed")
    return {"message": "System resumed", "emergency_stop": False}