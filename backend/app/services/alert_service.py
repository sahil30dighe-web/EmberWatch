from app.models import Alert, Mission, ist_now
from app.services.evidence_service import get_evidence_url
from sqlalchemy.orm import Session

def get_priority(alert_type: str) -> str:
    if alert_type == "fire_detected":
        return "critical"
    elif alert_type == "smoke_detected":
        return "warning"
    elif alert_type == "human_detected":
        return "info"
    return "info"

def get_message(alert_type: str) -> str:
    messages = {
        "fire_detected":  "🔥 Fire detected! Extinguisher triggered automatically.",
        "smoke_detected": "💨 Smoke detected! Monitoring situation.",
        "human_detected": "🧍 Human detected! Control room notified.",
    }
    return messages.get(alert_type, "Unknown alert")

async def trigger_alert(
    alert_type:   str,
    data:         dict,
    db:           Session = None,
    mission_id:   int     = None,
    evidence_path: str    = None
):
    print(f"🚨 ALERT [{alert_type}] — {get_message(alert_type)}")

    if db and mission_id:
        db_alert = Alert(
            mission_id     = mission_id,
            type           = alert_type,
            message        = get_message(alert_type),
            priority       = get_priority(alert_type),
            is_resolved    = False,
            timestamp      = ist_now(),
            evidence_path  = get_evidence_url(evidence_path)
        )
        db.add(db_alert)
        db.commit()

async def get_alerts(db: Session):
    return db.query(Alert).order_by(Alert.timestamp.desc()).all()

async def resolve_alert(alert_id: int, db: Session):
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if alert:
        alert.is_resolved = True
        db.commit()
    return alert