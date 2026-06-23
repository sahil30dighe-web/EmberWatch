from fastapi import APIRouter, Depends, Request
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.database import get_db
from app.auth import require_operator_or_admin
from app.models import User, Alert, Mission
from app.services.alert_service import get_alerts, resolve_alert
from app.services.evidence_service import EVIDENCE_DIR
from app.services.log_service import log_action
from app.schemas import AlertSchema
from typing import List
import os

router = APIRouter()

@router.get("/alerts", response_model=List[AlertSchema])
async def fetch_alerts(
    current_user: User = Depends(require_operator_or_admin),
    db:           Session = Depends(get_db)
):
    return await get_alerts(db)

@router.get("/alerts/mission/{mission_id}/stats")
async def mission_alert_stats(
    mission_id:   int,
    current_user: User = Depends(require_operator_or_admin),
    db:           Session = Depends(get_db)
):
    mission = db.query(Mission).filter(Mission.id == mission_id).first()
    if not mission:
        return {"fire": 0, "smoke": 0, "human": 0}
    fire  = db.query(Alert).filter(Alert.mission_id == mission_id, Alert.type == "fire_detected").count()
    smoke = db.query(Alert).filter(Alert.mission_id == mission_id, Alert.type == "smoke_detected").count()
    human = db.query(Alert).filter(Alert.mission_id == mission_id, Alert.type == "human_detected").count()
    return {"mission_id": mission_id, "fire": fire, "smoke": smoke, "human": human}

@router.patch("/alerts/{alert_id}/resolve")
async def resolve(
    alert_id:     int,
    request:      Request,
    current_user: User = Depends(require_operator_or_admin),
    db:           Session = Depends(get_db)
):
    alert = await resolve_alert(alert_id, db)
    if not alert:
        return {"error": "Alert not found"}
    log_action(db, current_user.username, current_user.role, "resolve_alert", {
        "alert_id": alert_id, "alert_type": alert.type
    }, user_id=current_user.id)
    return {"message": "Alert resolved", "id": alert_id}

# ✅ No auth on evidence — img src tags can't send JWT headers
@router.get("/evidence/{filename}")
async def get_evidence(filename: str):
    filepath = os.path.join(EVIDENCE_DIR, filename)
    if not os.path.exists(filepath):
        return {"error": "File not found"}
    return FileResponse(
        filepath,
        media_type = "image/jpeg",
        headers    = {"Access-Control-Allow-Origin": "*"}
    )