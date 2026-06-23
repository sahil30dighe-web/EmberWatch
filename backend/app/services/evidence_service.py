import cv2
import os
from datetime import datetime
from app.models import ist_now

# Evidence storage folder
EVIDENCE_DIR = os.path.join(
    os.path.dirname(__file__),
    "..", "..", "evidence"
)

def ensure_dir():
    os.makedirs(EVIDENCE_DIR, exist_ok=True)

def save_evidence_frame(frame, status: str, mission_id: int) -> str:
    """
    Save a single frame as evidence image.
    Returns the file path.
    """
    ensure_dir()

    timestamp  = ist_now().strftime("%Y%m%d_%H%M%S")
    filename   = f"{status}_mission{mission_id}_{timestamp}.jpg"
    filepath   = os.path.join(EVIDENCE_DIR, filename)

    cv2.imwrite(filepath, frame)
    print(f"📸 Evidence saved: {filename}")

    return filepath

def get_evidence_url(filepath: str) -> str:
    """Convert file path to URL for frontend."""
    if not filepath:
        return None
    filename = os.path.basename(filepath)
    return f"http://localhost:8000/api/evidence/{filename}"