from pydantic import BaseModel
from datetime import datetime
from typing import Optional, List

class DetectionSchema(BaseModel):
    id:            int
    label:         str
    confidence:    float
    status:        str
    timestamp:     datetime
    latitude:      Optional[float]
    longitude:     Optional[float]
    evidence_path: Optional[str]

    class Config:
        from_attributes = True

class AlertSchema(BaseModel):
    id:            int
    mission_id:    Optional[int]
    type:          str
    message:       str
    priority:      str
    is_resolved:   bool
    timestamp:     datetime
    evidence_path: Optional[str]

    class Config:
        from_attributes = True

class MissionSchema(BaseModel):
    id:           int
    started_at:   datetime
    ended_at:     Optional[datetime]
    is_active:    bool
    total_frames: int

    class Config:
        from_attributes = True