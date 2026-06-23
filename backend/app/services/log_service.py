from sqlalchemy.orm import Session
from app.models import ActionLog, ist_now
import json

def log_action(
    db:         Session,
    username:   str,
    role:       str,
    action:     str,
    details:    dict = None,
    ip_address: str = None,
    user_id:    int = None,
):
    """Log any admin or operator action to the database."""
    entry = ActionLog(
        user_id    = user_id,
        username   = username,
        role       = role,
        action     = action,
        details    = json.dumps(details) if details else None,
        ip_address = ip_address,
        timestamp  = ist_now(),
    )
    db.add(entry)
    db.commit()
    print(f"📋 LOG [{role}:{username}] {action}")
    return entry

def get_logs(db: Session, limit: int = 200):
    return db.query(ActionLog).order_by(ActionLog.timestamp.desc()).limit(limit).all()