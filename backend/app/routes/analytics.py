from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.auth import require_operator_or_admin, require_admin
from app.models import Mission, Detection, Alert, User, ist_now
from datetime import datetime, timedelta

router = APIRouter()

@router.get("/analytics/weekly")
def weekly_summary(
    current_user: User = Depends(require_operator_or_admin),
    db:           Session = Depends(get_db)
):
    today = ist_now().date()
    days  = []
    for i in range(6, -1, -1):
        day       = today - timedelta(days=i)
        day_start = datetime.combine(day, datetime.min.time())
        day_end   = datetime.combine(day, datetime.max.time())

        missions = db.query(Mission).filter(
            Mission.started_at >= day_start,
            Mission.started_at <= day_end
        ).count()

        suppressions = db.query(Alert).filter(
            Alert.timestamp >= day_start,
            Alert.timestamp <= day_end,
            Alert.type == "fire_detected"
        ).count()

        human_alerts = db.query(Alert).filter(
            Alert.timestamp >= day_start,
            Alert.timestamp <= day_end,
            Alert.type == "human_detected"
        ).count()

        days.append({
            "day":          day.strftime("%a"),
            "date":         day.strftime("%d %b"),
            "missions":     missions,
            "suppressions": suppressions,
            "human_alerts": human_alerts
        })
    return days

@router.get("/analytics/summary")
def total_summary(
    current_user: User = Depends(require_operator_or_admin),
    db:           Session = Depends(get_db)
):
    total_missions   = db.query(Mission).count()
    fires_suppressed = db.query(Alert).filter(Alert.type == "fire_detected").count()
    humans_detected  = db.query(Alert).filter(Alert.type == "human_detected").count()
    smoke_detected   = db.query(Alert).filter(Alert.type == "smoke_detected").count()
    unresolved       = db.query(Alert).filter(Alert.is_resolved == False).count()

    result = {
        "total_missions":    total_missions,
        "fires_suppressed":  fires_suppressed,
        "humans_detected":   humans_detected,
        "smoke_detected":    smoke_detected,
        "unresolved_alerts": unresolved,
    }

    # ✅ Admins get extra data
    if current_user.role == "admin":
        result["total_detections"] = db.query(Detection).count()
        result["total_alerts"]     = db.query(Alert).count()
        result["total_users"]      = db.query(User).count()

    return result

@router.get("/analytics/missions")
def mission_history(
    current_user: User = Depends(require_operator_or_admin),
    db:           Session = Depends(get_db)
):
    # Operators see last 5, admins see last 20
    limit    = 20 if current_user.role == "admin" else 5
    missions = db.query(Mission).order_by(Mission.started_at.desc()).limit(limit).all()

    result = []
    for m in missions:
        fire  = db.query(Alert).filter(Alert.mission_id == m.id, Alert.type == "fire_detected").count()
        smoke = db.query(Alert).filter(Alert.mission_id == m.id, Alert.type == "smoke_detected").count()
        human = db.query(Alert).filter(Alert.mission_id == m.id, Alert.type == "human_detected").count()
        result.append({
            "id": m.id, "started_at": m.started_at, "ended_at": m.ended_at,
            "is_active": m.is_active, "total_frames": m.total_frames,
            "fire_count": fire, "smoke_count": smoke, "human_count": human,
        })
    return result