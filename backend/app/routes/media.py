import os
import json
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse, StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import desc
from app.database import get_db
from app.auth import require_admin, require_operator_or_admin
from app.models import MediaFile, Mission, User
from typing import Optional

router = APIRouter()

VIDEOS_DIR   = os.path.join(os.path.dirname(__file__), "..", "..", "media", "videos")
EVIDENCE_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "evidence")

os.makedirs(VIDEOS_DIR,   exist_ok=True)
os.makedirs(EVIDENCE_DIR, exist_ok=True)


def media_to_dict(m: MediaFile) -> dict:
    return {
        "id":               m.id,
        "filename":         m.filename,
        "file_type":        m.file_type,
        "media_url":        m.media_url,
        "event_type":       m.event_type,
        "detection_label":  m.detection_label,
        "confidence":       round(m.confidence * 100, 1) if m.confidence else None,
        "fire_severity":    m.fire_severity,
        "latitude":         m.latitude,
        "longitude":        m.longitude,
        "size_bytes":       m.size_bytes,
        "size_kb":          round(m.size_bytes / 1024, 1) if m.size_bytes else None,
        "duration_sec":     m.duration_sec,
        "recorded_at":      m.recorded_at.isoformat() if m.recorded_at else None,
        "mission_id":       m.mission_id,
    }


# ─── Serve video files (streaming) ───────────────────────────────────────────

@router.get("/media/videos/{filename}")
async def serve_video(
    filename:     str,
    current_user: User = Depends(require_admin)
):
    """Admin only — stream a saved video clip."""
    # Sanitize filename
    filename = os.path.basename(filename)
    filepath = os.path.join(VIDEOS_DIR, filename)

    if not os.path.exists(filepath):
        raise HTTPException(status_code=404, detail="Video not found")

    def iterfile(path, chunk=1024 * 1024):
        with open(path, "rb") as f:
            while chunk_data := f.read(chunk):
                yield chunk_data

    file_size = os.path.getsize(filepath)
    return StreamingResponse(
        iterfile(filepath),
        media_type = "video/mp4",
        headers    = {
            "Content-Length":      str(file_size),
            "Accept-Ranges":       "bytes",
            "Content-Disposition": f'inline; filename="{filename}"',
        }
    )


# ─── Serve evidence images (no auth — needed for img src tags) ───────────────

@router.get("/media/images/{filename}")
async def serve_image(filename: str):
    """Serve evidence images. No auth — needed for img src tags."""
    filename = os.path.basename(filename)
    filepath = os.path.join(EVIDENCE_DIR, filename)
    if not os.path.exists(filepath):
        raise HTTPException(status_code=404, detail="Image not found")
    return FileResponse(
        filepath,
        media_type = "image/jpeg",
        headers    = {"Access-Control-Allow-Origin": "*"}
    )


# ─── Media library (admin only) ──────────────────────────────────────────────

@router.get("/media/library")
def get_media_library(
    file_type:  Optional[str] = None,   # "video" | "image"
    event_type: Optional[str] = None,   # "fire_detected" etc.
    mission_id: Optional[int] = None,
    limit:      int = 100,
    offset:     int = 0,
    admin:      User = Depends(require_admin),
    db:         Session = Depends(get_db)
):
    """Admin only — paginated media library with filters."""
    query = db.query(MediaFile).order_by(desc(MediaFile.recorded_at))

    if file_type:  query = query.filter(MediaFile.file_type  == file_type)
    if event_type: query = query.filter(MediaFile.event_type == event_type)
    if mission_id: query = query.filter(MediaFile.mission_id == mission_id)

    total   = query.count()
    records = query.offset(offset).limit(limit).all()

    return {
        "total":  total,
        "offset": offset,
        "limit":  limit,
        "items":  [media_to_dict(m) for m in records],
    }


@router.get("/media/stats")
def get_media_stats(
    admin: User = Depends(require_admin),
    db:    Session = Depends(get_db)
):
    """Admin only — storage summary statistics."""
    total        = db.query(MediaFile).count()
    total_videos = db.query(MediaFile).filter(MediaFile.file_type == "video").count()
    total_images = db.query(MediaFile).filter(MediaFile.file_type == "image").count()

    # Total size
    from sqlalchemy import func
    size_result = db.query(func.sum(MediaFile.size_bytes)).scalar()
    total_size_mb = round((size_result or 0) / (1024 * 1024), 1)

    # By event type
    from sqlalchemy import func as sqlfunc
    event_counts = {}
    for event in ["fire_detected", "smoke_detected", "human_detected"]:
        event_counts[event] = db.query(MediaFile).filter(
            MediaFile.event_type == event
        ).count()

    return {
        "total":          total,
        "total_videos":   total_videos,
        "total_images":   total_images,
        "total_size_mb":  total_size_mb,
        "by_event":       event_counts,
    }


@router.delete("/media/{media_id}")
def delete_media(
    media_id: int,
    admin:    User = Depends(require_admin),
    db:       Session = Depends(get_db)
):
    """Admin only — delete a media file from DB and disk."""
    media = db.query(MediaFile).filter(MediaFile.id == media_id).first()
    if not media:
        raise HTTPException(status_code=404, detail="Media file not found")

    # Delete from disk
    if media.file_type == "video":
        fpath = os.path.join(VIDEOS_DIR, media.filename)
    else:
        fpath = os.path.join(EVIDENCE_DIR, media.filename)

    if os.path.exists(fpath):
        os.remove(fpath)

    db.delete(media)
    db.commit()
    return {"message": f"Media file '{media.filename}' deleted"}