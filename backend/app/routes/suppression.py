from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from app.database import get_db
from app.auth import require_admin, require_operator_or_admin, get_current_user
from app.models import User, SuppressionEvent
from app.services.suppression_service import (
    save_suppression_event, get_suppression_events,
    update_suppression_outcome, calculate_fire_severity
)
from app.services.log_service import log_action
from pydantic import BaseModel
from typing import Optional
from datetime import datetime

router = APIRouter()

class ManualSuppressionRequest(BaseModel):
    mission_id:   int
    triggered_by: str
    latitude:     Optional[float] = None
    longitude:    Optional[float] = None
    notes:        Optional[str]   = None

class UpdateOutcomeRequest(BaseModel):
    success: bool
    notes:   Optional[str] = None

class SuppressionEventResponse(BaseModel):
    id:              int
    mission_id:      int
    trigger_type:    str
    triggered_by:    str
    fire_severity:   str
    fire_confidence: float
    fire_area_px:    Optional[int]
    latitude:        Optional[float]
    longitude:       Optional[float]
    success:         Optional[bool]
    notes:           Optional[str]
    timestamp:       datetime
    duration_sec:    Optional[float]
    evidence_path:   Optional[str]

    class Config:
        from_attributes = True

@router.get("/suppression", response_model=list[SuppressionEventResponse])
def get_all_suppressions(
    mission_id:   Optional[int] = None,
    current_user: User = Depends(require_operator_or_admin),
    db:           Session = Depends(get_db)
):
    if current_user.role == "operator":
        return db.query(SuppressionEvent)\
            .order_by(SuppressionEvent.timestamp.desc()).limit(20).all()
    return get_suppression_events(db, mission_id)

@router.get("/suppression/stats")
def suppression_stats(
    current_user: User = Depends(require_operator_or_admin),
    db:           Session = Depends(get_db)
):
    total      = db.query(SuppressionEvent).count()
    auto       = db.query(SuppressionEvent).filter(SuppressionEvent.trigger_type == "auto").count()
    manual     = db.query(SuppressionEvent).filter(SuppressionEvent.trigger_type == "manual").count()
    successful = db.query(SuppressionEvent).filter(SuppressionEvent.success == True).count()
    failed     = db.query(SuppressionEvent).filter(SuppressionEvent.success == False).count()
    unknown    = db.query(SuppressionEvent).filter(SuppressionEvent.success == None).count()
    severity_counts = {}
    for sev in ["low", "medium", "high", "critical"]:
        severity_counts[sev] = db.query(SuppressionEvent).filter(
            SuppressionEvent.fire_severity == sev
        ).count()
    return {
        "total": total, "auto_triggered": auto, "manual_triggered": manual,
        "successful": successful, "failed": failed, "outcome_unknown": unknown,
        "by_severity": severity_counts
    }

@router.post("/suppression/manual")
def manual_suppression(
    req:          ManualSuppressionRequest,
    request:      Request,
    current_user: User = Depends(require_operator_or_admin),
    db:           Session = Depends(get_db)
):
    """
    ✅ Admin → always allowed
    ✅ Operator → only if can_suppress permission granted by admin
    """
    if current_user.role == "operator" and not current_user.can_suppress:
        raise HTTPException(
            status_code = 403,
            detail      = "You don't have suppression permission. Ask admin to grant it."
        )

    event = save_suppression_event(
        db=db, mission_id=req.mission_id,
        trigger_type="manual", triggered_by=current_user.username,
        detections=[], gps={"lat": req.latitude, "lng": req.longitude},
        notes=req.notes,
    )

    log_action(db, current_user.username, current_user.role, "manual_suppression", {
        "mission_id": req.mission_id, "event_id": event.id,
        "ip": request.client.host
    }, user_id=current_user.id)

    return {"message": "Manual suppression triggered", "event_id": event.id}

@router.patch("/suppression/{event_id}/outcome")
def update_outcome(
    event_id:     int,
    req:          UpdateOutcomeRequest,
    current_user: User = Depends(require_admin),
    db:           Session = Depends(get_db)
):
    event = update_suppression_outcome(db, event_id, req.success, req.notes)
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    log_action(db, current_user.username, "admin", "update_suppression_outcome", {
        "event_id": event_id, "success": req.success
    }, user_id=current_user.id)
    return {"message": "Outcome updated", "event_id": event_id}