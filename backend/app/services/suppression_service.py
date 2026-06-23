from sqlalchemy.orm import Session
from app.models import SuppressionEvent, Detection, ist_now
from app.services.evidence_service import get_evidence_url
import math

def calculate_fire_severity(detections: list) -> dict:
    """
    Calculate fire severity from current frame detections.
    Returns severity level, area, and average confidence.
    """
    fire_detections = [
        d for d in detections
        if d.get("label") == "fire(danger)"
    ]

    if not fire_detections:
        return {
            "severity":      "none",
            "area_px":       0,
            "avg_confidence": 0.0,
            "count":         0
        }

    # Calculate total bounding box area
    total_area = 0
    for det in fire_detections:
        bbox     = det.get("bbox", {})
        width    = bbox.get("x2", 0) - bbox.get("x1", 0)
        height   = bbox.get("y2", 0) - bbox.get("y1", 0)
        total_area += width * height

    avg_conf = sum(d["confidence"] for d in fire_detections) / len(fire_detections)
    count    = len(fire_detections)

    # Severity based on area and confidence
    if total_area > 50000 or avg_conf > 0.90:
        severity = "critical"
    elif total_area > 20000 or avg_conf > 0.80:
        severity = "high"
    elif total_area > 8000 or avg_conf > 0.65:
        severity = "medium"
    else:
        severity = "low"

    return {
        "severity":       severity,
        "area_px":        total_area,
        "avg_confidence": round(avg_conf, 3),
        "count":          count
    }

def save_suppression_event(
    db:             Session,
    mission_id:     int,
    trigger_type:   str,       # "auto" or "manual"
    triggered_by:   str,       # "system" or username
    detections:     list,
    gps:            dict,
    evidence_path:  str = None,
    success:        bool = None,
    notes:          str = None,
    duration_sec:   float = None,
) -> SuppressionEvent:
    """
    Save a suppression event to the database.
    Called when fire extinguisher is triggered.
    """
    severity_data = calculate_fire_severity(detections)

    event = SuppressionEvent(
        mission_id      = mission_id,
        trigger_type    = trigger_type,
        triggered_by    = triggered_by,
        fire_severity   = severity_data["severity"],
        fire_confidence = severity_data["avg_confidence"],
        fire_area_px    = severity_data["area_px"],
        latitude        = gps.get("lat"),
        longitude       = gps.get("lng"),
        success         = success,
        notes           = notes,
        duration_sec    = duration_sec,
        evidence_path   = get_evidence_url(evidence_path),
        timestamp       = ist_now(),
    )

    db.add(event)
    db.commit()
    db.refresh(event)
    print(f"🚒 Suppression event #{event.id} saved — severity: {severity_data['severity']}, trigger: {trigger_type}")
    return event

def get_suppression_events(db: Session, mission_id: int = None):
    """Get all suppression events, optionally filtered by mission."""
    query = db.query(SuppressionEvent)
    if mission_id:
        query = query.filter(SuppressionEvent.mission_id == mission_id)
    return query.order_by(SuppressionEvent.timestamp.desc()).all()

def update_suppression_outcome(
    db:         Session,
    event_id:   int,
    success:    bool,
    notes:      str = None
):
    """Update suppression success/failure after the fact."""
    event = db.query(SuppressionEvent).filter(SuppressionEvent.id == event_id).first()
    if event:
        event.success = success
        event.notes   = notes
        db.commit()
    return event