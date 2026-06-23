from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from app.database import get_db
from app.auth import get_current_user, require_admin, require_operator_or_admin
from app.models import IncidentReport, User, Mission, ist_now
from app.services.log_service import log_action
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

router = APIRouter()


# ─── Schemas ──────────────────────────────────────────────────────────────────

class ReportCreate(BaseModel):
    title:           str
    incident_type:   str
    location_desc:   str
    severity:        str
    incident_date:   str          # ISO string from frontend
    description:     str
    actions_taken:   str
    equipment_used:  Optional[str] = None
    injuries:        Optional[str] = "none"
    property_damage: Optional[str] = None
    outcome:         str
    recommendations: Optional[str] = None
    mission_id:      Optional[int] = None
    status:          Optional[str] = "draft"   # draft or submitted


class ReportUpdate(BaseModel):
    title:           Optional[str] = None
    incident_type:   Optional[str] = None
    location_desc:   Optional[str] = None
    severity:        Optional[str] = None
    incident_date:   Optional[str] = None
    description:     Optional[str] = None
    actions_taken:   Optional[str] = None
    equipment_used:  Optional[str] = None
    injuries:        Optional[str] = None
    property_damage: Optional[str] = None
    outcome:         Optional[str] = None
    recommendations: Optional[str] = None
    mission_id:      Optional[int] = None


class ReviewRequest(BaseModel):
    action:  str           # "approve" or "reject"
    comment: Optional[str] = None


def report_to_dict(r: IncidentReport) -> dict:
    return {
        "id":              r.id,
        "title":           r.title,
        "incident_type":   r.incident_type,
        "location_desc":   r.location_desc,
        "severity":        r.severity,
        "incident_date":   r.incident_date.isoformat() if r.incident_date else None,
        "description":     r.description,
        "actions_taken":   r.actions_taken,
        "equipment_used":  r.equipment_used,
        "injuries":        r.injuries,
        "property_damage": r.property_damage,
        "outcome":         r.outcome,
        "recommendations": r.recommendations,
        "mission_id":      r.mission_id,
        "status":          r.status,
        "author_id":       r.author_id,
        "author_name":     r.author.full_name if r.author else "Unknown",
        "author_username": r.author.username if r.author else "unknown",
        "reviewed_by":     r.reviewed_by,
        "review_comment":  r.review_comment,
        "reviewed_at":     r.reviewed_at.isoformat() if r.reviewed_at else None,
        "created_at":      r.created_at.isoformat() if r.created_at else None,
        "updated_at":      r.updated_at.isoformat() if r.updated_at else None,
        "submitted_at":    r.submitted_at.isoformat() if r.submitted_at else None,
    }


# ─── Operator: Create + manage own reports ───────────────────────────────────

@router.get("/reports")
def get_reports(
    current_user: User = Depends(require_operator_or_admin),
    db:           Session = Depends(get_db)
):
    """
    Operators see only their own reports.
    Admins see ALL reports from everyone.
    """
    if current_user.role == "admin":
        reports = db.query(IncidentReport)\
            .order_by(IncidentReport.created_at.desc()).all()
    else:
        reports = db.query(IncidentReport)\
            .filter(IncidentReport.author_id == current_user.id)\
            .order_by(IncidentReport.created_at.desc()).all()
    return [report_to_dict(r) for r in reports]


@router.get("/reports/pending")
def get_pending_reports(
    admin: User = Depends(require_admin),
    db:    Session = Depends(get_db)
):
    """Admin only — reports awaiting review (submitted but not approved/rejected)."""
    reports = db.query(IncidentReport)\
        .filter(IncidentReport.status == "submitted")\
        .order_by(IncidentReport.submitted_at.asc()).all()
    return [report_to_dict(r) for r in reports]


@router.get("/reports/{report_id}")
def get_report(
    report_id:    int,
    current_user: User = Depends(require_operator_or_admin),
    db:           Session = Depends(get_db)
):
    """Get single report. Operators can only view their own."""
    report = db.query(IncidentReport).filter(IncidentReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    if current_user.role != "admin" and report.author_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    return report_to_dict(report)


@router.post("/reports")
def create_report(
    req:          ReportCreate,
    current_user: User = Depends(require_operator_or_admin),
    db:           Session = Depends(get_db)
):
    """Create a new incident report (draft or submitted)."""
    # Parse date
    try:
        inc_date = datetime.fromisoformat(req.incident_date.replace("Z", "+00:00"))
    except Exception:
        inc_date = ist_now()

    report = IncidentReport(
        author_id      = current_user.id,
        mission_id     = req.mission_id,
        title          = req.title,
        incident_type  = req.incident_type,
        location_desc  = req.location_desc,
        severity       = req.severity,
        incident_date  = inc_date,
        description    = req.description,
        actions_taken  = req.actions_taken,
        equipment_used = req.equipment_used,
        injuries       = req.injuries or "none",
        property_damage= req.property_damage,
        outcome        = req.outcome,
        recommendations= req.recommendations,
        status         = req.status or "draft",
        submitted_at   = ist_now() if req.status == "submitted" else None,
    )
    db.add(report)
    db.commit()
    db.refresh(report)

    action = "report_submitted" if req.status == "submitted" else "report_created"
    log_action(db, current_user.username, current_user.role, action, {
        "report_id": report.id, "title": req.title
    }, user_id=current_user.id)

    return report_to_dict(report)


@router.patch("/reports/{report_id}")
def update_report(
    report_id:    int,
    req:          ReportUpdate,
    current_user: User = Depends(require_operator_or_admin),
    db:           Session = Depends(get_db)
):
    """Update a draft report. Cannot edit approved/rejected reports."""
    report = db.query(IncidentReport).filter(IncidentReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    if report.author_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Access denied")
    if report.status in ("approved", "rejected"):
        raise HTTPException(status_code=400, detail="Cannot edit a reviewed report")

    if req.title           is not None: report.title           = req.title
    if req.incident_type   is not None: report.incident_type   = req.incident_type
    if req.location_desc   is not None: report.location_desc   = req.location_desc
    if req.severity        is not None: report.severity        = req.severity
    if req.description     is not None: report.description     = req.description
    if req.actions_taken   is not None: report.actions_taken   = req.actions_taken
    if req.equipment_used  is not None: report.equipment_used  = req.equipment_used
    if req.injuries        is not None: report.injuries        = req.injuries
    if req.property_damage is not None: report.property_damage = req.property_damage
    if req.outcome         is not None: report.outcome         = req.outcome
    if req.recommendations is not None: report.recommendations = req.recommendations
    if req.mission_id      is not None: report.mission_id      = req.mission_id
    if req.incident_date   is not None:
        try:
            report.incident_date = datetime.fromisoformat(req.incident_date.replace("Z", "+00:00"))
        except Exception:
            pass
    report.updated_at = ist_now()

    db.commit()
    db.refresh(report)

    log_action(db, current_user.username, current_user.role, "report_updated", {
        "report_id": report_id
    }, user_id=current_user.id)
    return report_to_dict(report)


@router.post("/reports/{report_id}/submit")
def submit_report(
    report_id:    int,
    current_user: User = Depends(require_operator_or_admin),
    db:           Session = Depends(get_db)
):
    """Submit a draft report for admin review."""
    report = db.query(IncidentReport).filter(IncidentReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    if report.author_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    if report.status != "draft":
        raise HTTPException(status_code=400, detail=f"Report is already {report.status}")

    report.status       = "submitted"
    report.submitted_at = ist_now()
    report.updated_at   = ist_now()
    db.commit()
    db.refresh(report)

    log_action(db, current_user.username, current_user.role, "report_submitted", {
        "report_id": report_id, "title": report.title
    }, user_id=current_user.id)
    return report_to_dict(report)


@router.delete("/reports/{report_id}")
def delete_report(
    report_id:    int,
    current_user: User = Depends(require_operator_or_admin),
    db:           Session = Depends(get_db)
):
    """Delete a draft report. Operators can only delete their own drafts."""
    report = db.query(IncidentReport).filter(IncidentReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    if report.author_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Access denied")
    if report.status != "draft" and current_user.role != "admin":
        raise HTTPException(status_code=400, detail="Only admin can delete submitted/reviewed reports")

    log_action(db, current_user.username, current_user.role, "report_deleted", {
        "report_id": report_id, "title": report.title
    }, user_id=current_user.id)
    db.delete(report)
    db.commit()
    return {"message": "Report deleted"}


# ─── Admin: Review reports ────────────────────────────────────────────────────

@router.post("/reports/{report_id}/review")
def review_report(
    report_id: int,
    req:       ReviewRequest,
    request:   Request,
    admin:     User = Depends(require_admin),
    db:        Session = Depends(get_db)
):
    """Admin only — approve or reject a submitted report."""
    if req.action not in ("approve", "reject"):
        raise HTTPException(status_code=400, detail="Action must be 'approve' or 'reject'")

    report = db.query(IncidentReport).filter(IncidentReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    if report.status != "submitted":
        raise HTTPException(status_code=400, detail=f"Report status is '{report.status}' — can only review submitted reports")

    report.status         = "approved" if req.action == "approve" else "rejected"
    report.reviewed_by    = admin.username
    report.review_comment = req.comment
    report.reviewed_at    = ist_now()
    report.updated_at     = ist_now()
    db.commit()
    db.refresh(report)

    log_action(db, admin.username, "admin", f"report_{report.status}", {
        "report_id":    report_id,
        "title":        report.title,
        "author":       report.author.username if report.author else "unknown",
        "comment":      req.comment,
    }, user_id=admin.id)

    return report_to_dict(report)


@router.get("/reports/stats/summary")
def reports_summary(
    current_user: User = Depends(require_operator_or_admin),
    db:           Session = Depends(get_db)
):
    """Summary counts for the reports dashboard."""
    base = db.query(IncidentReport)
    if current_user.role != "admin":
        base = base.filter(IncidentReport.author_id == current_user.id)

    return {
        "total":     base.count(),
        "draft":     base.filter(IncidentReport.status == "draft").count(),
        "submitted": base.filter(IncidentReport.status == "submitted").count(),
        "approved":  base.filter(IncidentReport.status == "approved").count(),
        "rejected":  base.filter(IncidentReport.status == "rejected").count(),
    }