import cv2
import os
import threading
import time
from datetime import datetime, timezone, timedelta

IST        = timezone(timedelta(hours=5, minutes=30))
VIDEOS_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "media", "videos")

def ist_now():
    return datetime.now(IST).replace(tzinfo=None)

os.makedirs(VIDEOS_DIR, exist_ok=True)

# Active recorders keyed by "missionId_eventType"
_active_recorders: dict = {}
_lock = threading.Lock()


class VideoRecorder:
    """
    Records MP4 clips using XVID codec (most reliable cross-platform).
    Writes frames synchronously in a background thread to avoid blocking.
    """

    FPS    = 10
    WIDTH  = 640
    HEIGHT = 360

    def __init__(self, mission_id: int, event_type: str):
        self.mission_id  = mission_id
        self.event_type  = event_type
        self.is_writing  = False
        self._stop_flag  = threading.Event()
        self._frame_q    = []
        self._frame_lock = threading.Lock()

        ts           = ist_now().strftime("%Y%m%d_%H%M%S")
        self.filename    = f"{event_type}_mission{mission_id}_{ts}.mp4"
        self.path        = os.path.join(VIDEOS_DIR, self.filename)
        self.started_at  = ist_now()
        self._frame_count = 0

        # Try XVID first (most reliable), fall back to mp4v
        for fourcc_str in ["XVID", "mp4v", "MJPG"]:
            try:
                fourcc = cv2.VideoWriter_fourcc(*fourcc_str)
                writer = cv2.VideoWriter(
                    self.path, fourcc, self.FPS, (self.WIDTH, self.HEIGHT)
                )
                if writer.isOpened():
                    self._writer    = writer
                    self._codec     = fourcc_str
                    self.is_writing = True
                    print(f"🎥 Recording started [{fourcc_str}]: {self.filename}")
                    break
                writer.release()
            except Exception as e:
                print(f"Codec {fourcc_str} failed: {e}")

        if not self.is_writing:
            print(f"❌ Could not open VideoWriter for {self.filename}")

        # Background writer thread
        if self.is_writing:
            self._thread = threading.Thread(target=self._write_loop, daemon=True)
            self._thread.start()

    def _write_loop(self):
        """Background thread: drain frame queue and write to file."""
        while not self._stop_flag.is_set() or self._frame_q:
            with self._frame_lock:
                if self._frame_q:
                    frame = self._frame_q.pop(0)
                else:
                    frame = None
            if frame is not None:
                self._writer.write(frame)
                self._frame_count += 1
            else:
                time.sleep(0.01)

    def add_frame(self, frame_bgr):
        """Add a BGR numpy frame. Thread-safe."""
        if not self.is_writing or self._stop_flag.is_set():
            return
        try:
            resized = cv2.resize(frame_bgr, (self.WIDTH, self.HEIGHT))
            with self._frame_lock:
                # Cap queue at 500 frames (~50s at 10fps) to prevent memory issues
                if len(self._frame_q) < 500:
                    self._frame_q.append(resized)
        except Exception as e:
            print(f"add_frame error: {e}")

    def stop(self) -> str:
        """Stop recording, flush all frames, release writer. Returns saved path."""
        if not self.is_writing:
            return self.path

        self.is_writing = False
        self._stop_flag.set()

        # Wait for writer thread to finish (max 10 seconds)
        if hasattr(self, '_thread'):
            self._thread.join(timeout=10)

        # Write any remaining frames
        with self._frame_lock:
            remaining = list(self._frame_q)
            self._frame_q.clear()
        for f in remaining:
            self._writer.write(f)
            self._frame_count += 1

        self._writer.release()

        size_bytes = os.path.getsize(self.path) if os.path.exists(self.path) else 0
        print(f"✅ Video saved: {self.filename} | frames={self._frame_count} | size={size_bytes//1024}KB")

        # If file is too small (< 5KB), it's corrupt — delete it
        if size_bytes < 5 * 1024:
            print(f"⚠️  Video too small ({size_bytes}B), likely corrupt — deleting")
            try:
                os.remove(self.path)
            except:
                pass
            return None

        return self.path


# ─── Module-level API ─────────────────────────────────────────────────────────

def start_recording(mission_id: int, event_type: str) -> "VideoRecorder":
    key = f"{mission_id}_{event_type}"
    with _lock:
        existing = _active_recorders.get(key)
        if existing and existing.is_writing:
            return existing
        recorder = VideoRecorder(mission_id, event_type)
        if recorder.is_writing:
            _active_recorders[key] = recorder
        return recorder


def add_frame_to_recorders(frame_bgr, mission_id: int):
    """Feed a frame to all active recorders for this mission."""
    with _lock:
        keys = [k for k in _active_recorders if k.startswith(f"{mission_id}_")]
        recorders = [_active_recorders[k] for k in keys]
    for r in recorders:
        r.add_frame(frame_bgr)


def stop_recording(mission_id: int, event_type: str):
    key = f"{mission_id}_{event_type}"
    with _lock:
        recorder = _active_recorders.pop(key, None)
    if recorder:
        return recorder.stop()
    return None


def stop_all_for_mission(mission_id: int):
    with _lock:
        keys      = [k for k in _active_recorders if k.startswith(f"{mission_id}_")]
        recorders = [(k, _active_recorders.pop(k)) for k in keys]
    for _, r in recorders:
        r.stop()


def is_recording(mission_id: int, event_type: str) -> bool:
    key = f"{mission_id}_{event_type}"
    with _lock:
        r = _active_recorders.get(key)
        return r is not None and r.is_writing