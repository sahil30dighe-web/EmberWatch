from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text, BigInteger
from sqlalchemy.orm import relationship
from datetime import datetime, timezone, timedelta
from app.database import Base

IST = timezone(timedelta(hours=5, minutes=30))

def ist_now():
    return datetime.now(IST).replace(tzinfo=None)


class User(Base):
    __tablename__ = "users"

    id              = Column(Integer, primary_key=True, index=True)
    username        = Column(String, unique=True, index=True)
    email           = Column(String, unique=True, index=True)
    full_name       = Column(String)
    role            = Column(String, default="operator")
    hashed_password = Column(String)
    is_active       = Column(Boolean, default=True)
    can_suppress    = Column(Boolean, default=False)
    created_at      = Column(DateTime, default=ist_now)

    action_logs      = relationship("ActionLog",      back_populates="user")
    incident_reports = relationship("IncidentReport", back_populates="author")


class Mission(Base):
    __tablename__ = "missions"

    id           = Column(Integer, primary_key=True, index=True)
    started_at   = Column(DateTime, default=ist_now)
    ended_at     = Column(DateTime, nullable=True)
    is_active    = Column(Boolean, default=True)
    total_frames = Column(Integer, default=0)
    fire_count   = Column(Integer, default=0)
    smoke_count  = Column(Integer, default=0)
    human_count  = Column(Integer, default=0)

    detections         = relationship("Detection",        back_populates="mission")
    alerts             = relationship("Alert",            back_populates="mission")
    suppression_events = relationship("SuppressionEvent", back_populates="mission")
    incident_reports   = relationship("IncidentReport",   back_populates="mission")
    media_files        = relationship("MediaFile",         back_populates="mission")


class Detection(Base):
    __tablename__ = "detections"

    id             = Column(Integer, primary_key=True, index=True)
    mission_id     = Column(Integer, ForeignKey("missions.id"))
    label          = Column(String)
    confidence     = Column(Float)
    status         = Column(String)
    timestamp      = Column(DateTime, default=ist_now)
    latitude       = Column(Float,  nullable=True)
    longitude      = Column(Float,  nullable=True)
    evidence_path  = Column(String, nullable=True)
    fire_severity  = Column(String, nullable=True)
    fire_area_px   = Column(Integer, nullable=True)
    avg_confidence = Column(Float,  nullable=True)

    mission = relationship("Mission", back_populates="detections")


class Alert(Base):
    __tablename__ = "alerts"

    id            = Column(Integer, primary_key=True, index=True)
    mission_id    = Column(Integer, ForeignKey("missions.id"))
    type          = Column(String)
    message       = Column(String)
    priority      = Column(String)
    is_resolved   = Column(Boolean, default=False)
    timestamp     = Column(DateTime, default=ist_now)
    evidence_path = Column(String,   nullable=True)

    mission = relationship("Mission", back_populates="alerts")


class SuppressionEvent(Base):
    __tablename__ = "suppression_events"

    id              = Column(Integer, primary_key=True, index=True)
    mission_id      = Column(Integer, ForeignKey("missions.id"))
    trigger_type    = Column(String)
    triggered_by    = Column(String)
    fire_severity   = Column(String)
    fire_confidence = Column(Float)
    fire_area_px    = Column(Integer, nullable=True)
    latitude        = Column(Float,   nullable=True)
    longitude       = Column(Float,   nullable=True)
    success         = Column(Boolean, nullable=True)
    notes           = Column(String,  nullable=True)
    timestamp       = Column(DateTime, default=ist_now)
    duration_sec    = Column(Float,   nullable=True)
    evidence_path   = Column(String,  nullable=True)

    mission = relationship("Mission", back_populates="suppression_events")


class ActionLog(Base):
    __tablename__ = "action_logs"

    id         = Column(Integer, primary_key=True, index=True)
    user_id    = Column(Integer, ForeignKey("users.id"), nullable=True)
    username   = Column(String)
    role       = Column(String)
    action     = Column(String)
    details    = Column(Text,   nullable=True)
    ip_address = Column(String, nullable=True)
    timestamp  = Column(DateTime, default=ist_now)

    user = relationship("User", back_populates="action_logs")


class IncidentReport(Base):
    __tablename__ = "incident_reports"

    id               = Column(Integer, primary_key=True, index=True)
    author_id        = Column(Integer, ForeignKey("users.id"))
    mission_id       = Column(Integer, ForeignKey("missions.id"), nullable=True)
    title            = Column(String)
    incident_type    = Column(String)
    location_desc    = Column(String)
    severity         = Column(String)
    incident_date    = Column(DateTime)
    description      = Column(Text)
    actions_taken    = Column(Text)
    equipment_used   = Column(Text,   nullable=True)
    injuries         = Column(String, nullable=True)
    property_damage  = Column(String, nullable=True)
    outcome          = Column(Text)
    recommendations  = Column(Text,   nullable=True)
    status           = Column(String, default="draft")
    reviewed_by      = Column(String, nullable=True)
    review_comment   = Column(Text,   nullable=True)
    reviewed_at      = Column(DateTime, nullable=True)
    created_at       = Column(DateTime, default=ist_now)
    updated_at       = Column(DateTime, default=ist_now, onupdate=ist_now)
    submitted_at     = Column(DateTime, nullable=True)

    author  = relationship("User",    back_populates="incident_reports")
    mission = relationship("Mission", back_populates="incident_reports")


class MediaFile(Base):
    """
    Tracks every saved video clip and evidence image.
    Videos are saved when a detection event is confirmed.
    Images (evidence frames) are saved on each detection.
    """
    __tablename__ = "media_files"

    id            = Column(Integer,  primary_key=True, index=True)
    mission_id    = Column(Integer,  ForeignKey("missions.id"), nullable=True)

    # File info
    filename      = Column(String,   unique=True, index=True)
    file_type     = Column(String)   # "video" or "image"
    media_url     = Column(String)   # relative URL served by FastAPI

    # What triggered this recording
    event_type    = Column(String)   # fire_detected / smoke_detected / human_detected
    detection_label = Column(String, nullable=True)  # fire(danger) / smoke / human
    confidence    = Column(Float,    nullable=True)
    fire_severity = Column(String,   nullable=True)  # low/medium/high/critical

    # Location at time of recording
    latitude      = Column(Float,    nullable=True)
    longitude     = Column(Float,    nullable=True)

    # File size
    size_bytes    = Column(BigInteger, nullable=True)

    # Duration for videos
    duration_sec  = Column(Float,    nullable=True)

    # Timestamps
    recorded_at   = Column(DateTime, default=ist_now)

    mission = relationship("Mission", back_populates="media_files")