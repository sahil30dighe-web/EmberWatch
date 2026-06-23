import cv2
import asyncio
import base64
import math
import random
import time
import os
from app.services.ml_service import predict_image, draw_boxes
from app.services.evidence_service import save_evidence_frame, get_evidence_url, EVIDENCE_DIR
from app.services.suppression_service import save_suppression_event, calculate_fire_severity
from app.services.video_service import start_recording, add_frame_to_recorders, stop_all_for_mission
from app.database import SessionLocal
from app.models import Mission, Detection, MediaFile, ist_now
from app.services.alert_service import trigger_alert
from app.routes.settings import load_settings

FPS_SAFE  = 0.1
FPS_ALERT = 0.033
BASE_LAT  = 18.5204
BASE_LNG  = 73.8567

# Per-event video duration (seconds of recording after detection confirmed)
VIDEO_DURATION_SEC = 25
# Cooldown between starting new video clips for same event type (seconds)
VIDEO_COOLDOWN_SEC = 60


def simulate_gps(frame_count: int) -> dict:
    angle  = (frame_count * 0.01) % (2 * math.pi)
    radius = 0.001
    lat    = BASE_LAT + radius * math.sin(angle) + random.uniform(-0.00002, 0.00002)
    lng    = BASE_LNG + radius * math.cos(angle) + random.uniform(-0.00002, 0.00002)
    return {"lat": round(lat, 7), "lng": round(lng, 7)}


def save_media_record(
    db, mission_id, filename, file_type, media_url,
    event_type, detection_label=None, confidence=None,
    fire_severity=None, lat=None, lng=None,
    size_bytes=None, duration_sec=None
):
    """Save a MediaFile record to the database."""
    try:
        record = MediaFile(
            mission_id      = mission_id,
            filename        = filename,
            file_type       = file_type,
            media_url       = media_url,
            event_type      = event_type,
            detection_label = detection_label,
            confidence      = confidence,
            fire_severity   = fire_severity,
            latitude        = lat,
            longitude       = lng,
            size_bytes      = size_bytes,
            duration_sec    = duration_sec,
            recorded_at     = ist_now(),
        )
        db.add(record)
        db.commit()
    except Exception as e:
        print(f"MediaFile save error: {e}")


async def stream_mobile_camera(websocket):
    db      = SessionLocal()
    mission = None

    # Track active video recorders: event_type -> (recorder, start_time)
    video_recorders     = {}
    last_video_time     = {}    # event_type -> timestamp
    last_suppression_time = 0

    try:
        settings      = load_settings()
        predict_every = int(settings.get("predict_every", 3))

        mission = Mission(started_at=ist_now(), is_active=True)
        db.add(mission)
        db.commit()
        db.refresh(mission)
        mission_id = mission.id
        print(f"✅ Mission #{mission_id} started")

        camera_url = settings.get("camera_url", "http://192.0.0.4:8080/video")
        if str(camera_url).strip() in ["0", "1"]:
            camera_url = int(str(camera_url).strip())

        cap = cv2.VideoCapture(camera_url)
        cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)

        if not cap.isOpened():
            await websocket.send_json({"error": f"Cannot connect to camera: {camera_url}"})
            return

        print(f"✅ Camera connected!")

        frame_count           = 0
        retry_count           = 0
        MAX_RETRIES           = 10
        frontend_alive        = True
        last_result           = {
            "status": "safe", "detections": [],
            "trigger_extinguisher": False, "send_alert": False,
            "inference_ms": 0
        }
        last_alert_time       = {}
        last_evidence_time    = {}
        current_gps           = simulate_gps(0)
        fps_start             = time.time()
        fps_counter           = 0
        current_fps           = 0.0
        start_time            = time.time()

        while frontend_alive:
            frame_start = time.time()
            ret, frame  = cap.read()

            if not ret:
                retry_count += 1
                if retry_count >= MAX_RETRIES:
                    print("🔁 Camera reconnecting...")
                    cap.release()
                    await asyncio.sleep(2)
                    cap = cv2.VideoCapture(camera_url)
                    cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
                    retry_count = 0
                    try:
                        await websocket.send_json({"status": "reconnecting"})
                    except:
                        frontend_alive = False
                        break
                await asyncio.sleep(0.05)
                continue

            retry_count  = 0
            frame_count += 1
            fps_counter += 1

            elapsed = time.time() - fps_start
            if elapsed >= 1.0:
                current_fps = round(fps_counter / elapsed, 1)
                fps_counter = 0
                fps_start   = time.time()

            if frame_count % 10 == 0:
                current_gps = simulate_gps(frame_count)

            if frame_count % 30 == 0:
                try:
                    m = db.query(Mission).filter(Mission.id == mission_id).first()
                    if m:
                        m.total_frames = frame_count
                        db.commit()
                except:
                    pass

            # ── AI Prediction ──────────────────────────────────────────────
            if frame_count % predict_every == 0:
                last_result   = predict_image(frame)
                evidence_path = None
                now           = time.time()

                if last_result["status"] != "safe":
                    severity_data = calculate_fire_severity(last_result["detections"])

                    # ── Evidence frame (JPEG) ──────────────────────────────
                    last_ev = last_evidence_time.get(last_result["status"], 0)
                    if now - last_ev > 10:
                        annotated_ev  = draw_boxes(frame.copy(), last_result["detections"])
                        evidence_path = save_evidence_frame(
                            annotated_ev, last_result["status"], mission_id
                        )
                        last_evidence_time[last_result["status"]] = now

                        # Save image MediaFile record
                        if evidence_path:
                            ev_filename = os.path.basename(evidence_path)
                            size        = os.path.getsize(evidence_path) if os.path.exists(evidence_path) else 0
                            first_det   = last_result["detections"][0] if last_result["detections"] else {}
                            save_media_record(
                                db         = db,
                                mission_id = mission_id,
                                filename   = ev_filename,
                                file_type  = "image",
                                media_url  = f"/api/media/images/{ev_filename}",
                                event_type = last_result["status"],
                                detection_label = first_det.get("label"),
                                confidence      = first_det.get("confidence"),
                                fire_severity   = severity_data["severity"] if last_result["status"] == "fire_detected" else None,
                                lat        = current_gps["lat"],
                                lng        = current_gps["lng"],
                                size_bytes = size,
                            )

                    # ── Video clip recording ───────────────────────────────
                    event_type = last_result["status"]
                    last_vid   = last_video_time.get(event_type, 0)

                    if now - last_vid > VIDEO_COOLDOWN_SEC:
                        # Start a new video clip
                        from app.services.video_service import start_recording as _start
                        recorder = _start(mission_id, event_type)
                        video_recorders[event_type] = {
                            "recorder":   recorder,
                            "start_time": now,
                            "severity":   severity_data["severity"] if event_type == "fire_detected" else None,
                            "confidence": last_result["detections"][0].get("confidence") if last_result["detections"] else None,
                            "label":      last_result["detections"][0].get("label") if last_result["detections"] else None,
                        }
                        last_video_time[event_type] = now
                        print(f"🎥 Started {event_type} video clip for mission {mission_id}")

                    # Save Detection to DB
                    first_det = last_result["detections"][0] if last_result["detections"] else {}
                    detection = Detection(
                        mission_id     = mission_id,
                        label          = first_det.get("label", "unknown"),
                        confidence     = first_det.get("confidence", 0.0),
                        status         = last_result["status"],
                        latitude       = current_gps["lat"],
                        longitude      = current_gps["lng"],
                        timestamp      = ist_now(),
                        evidence_path  = get_evidence_url(evidence_path),
                        fire_severity  = severity_data["severity"] if last_result["status"] == "fire_detected" else None,
                        fire_area_px   = severity_data["area_px"]  if last_result["status"] == "fire_detected" else None,
                        avg_confidence = severity_data["avg_confidence"],
                    )
                    db.add(detection)
                    db.commit()

                    # Alert cooldown
                    for alert_type in ["fire_detected", "human_detected", "smoke_detected"]:
                        if last_result["status"] == alert_type:
                            last_t = last_alert_time.get(alert_type, 0)
                            if now - last_t > 10:
                                await trigger_alert(
                                    alert_type, last_result,
                                    db, mission_id, evidence_path
                                )
                                last_alert_time[alert_type] = now

                    # Suppression event
                    if last_result["trigger_extinguisher"] and (now - last_suppression_time > 30):
                        save_suppression_event(
                            db=db, mission_id=mission_id,
                            trigger_type="auto", triggered_by="system",
                            detections=last_result["detections"],
                            gps=current_gps, evidence_path=evidence_path,
                            notes=f"Auto-triggered at frame {frame_count}"
                        )
                        last_suppression_time = now

            # ── Feed raw frame to active video recorders ───────────────────
            add_frame_to_recorders(frame, mission_id)

            # ── Stop video clips that have run their duration ──────────────
            now = time.time()
            for event_type, rec_info in list(video_recorders.items()):
                elapsed = now - rec_info["start_time"]
                if elapsed >= VIDEO_DURATION_SEC and rec_info["recorder"].is_writing:
                    recorder  = rec_info["recorder"]
                    saved_path = recorder.stop()
                    del video_recorders[event_type]

                    if saved_path and os.path.exists(saved_path):
                        fname    = os.path.basename(saved_path)
                        size     = os.path.getsize(saved_path)
                        duration = elapsed
                        save_media_record(
                            db         = db,
                            mission_id = mission_id,
                            filename   = fname,
                            file_type  = "video",
                            media_url  = f"/api/media/videos/{fname}",
                            event_type = event_type,
                            detection_label = rec_info.get("label"),
                            confidence      = rec_info.get("confidence"),
                            fire_severity   = rec_info.get("severity"),
                            lat        = current_gps["lat"],
                            lng        = current_gps["lng"],
                            size_bytes = size,
                            duration_sec = round(duration, 1),
                        )
                        print(f"✅ Video clip saved: {fname} ({size//1024}KB)")

            # ── Encode and send frame ──────────────────────────────────────
            annotated    = draw_boxes(frame.copy(), last_result["detections"])
            annotated    = cv2.resize(annotated, (640, 360))
            _, buffer    = cv2.imencode(".jpg", annotated, [cv2.IMWRITE_JPEG_QUALITY, 50])
            frame_b64    = base64.b64encode(buffer).decode("utf-8")
            latency_ms   = round((time.time() - frame_start) * 1000, 1)
            uptime_sec   = int(time.time() - start_time)

            severity_data = calculate_fire_severity(last_result["detections"])

            try:
                await websocket.send_json({
                    "frame":                frame_b64,
                    "status":               last_result["status"],
                    "detections":           last_result["detections"],
                    "trigger_extinguisher": last_result["trigger_extinguisher"],
                    "send_alert":           last_result["send_alert"],
                    "mission_id":           mission_id,
                    "frame_count":          frame_count,
                    "gps":                  current_gps,
                    "fire_severity":        severity_data["severity"],
                    "fire_confidence":      severity_data["avg_confidence"],
                    "fire_area_px":         severity_data["area_px"],
                    "battery_pct":          None,
                    "battery_v":            None,
                    "health": {
                        "fps":          current_fps,
                        "latency_ms":   latency_ms,
                        "inference_ms": last_result.get("inference_ms", 0),
                        "uptime_sec":   uptime_sec,
                    }
                })
            except:
                frontend_alive = False
                break

            sleep_time = FPS_ALERT if last_result["status"] in [
                "fire_detected", "human_detected"
            ] else FPS_SAFE
            await asyncio.sleep(sleep_time)

    except Exception as e:
        print(f"Stream error: {e}")
        import traceback; traceback.print_exc()

    finally:
        # Stop all active video recordings
        for rec_info in video_recorders.values():
            try:
                saved_path = rec_info["recorder"].stop()
                if saved_path and os.path.exists(saved_path):
                    fname = os.path.basename(saved_path)
                    size  = os.path.getsize(saved_path)
                    save_media_record(
                        db=db, mission_id=mission_id if mission else None,
                        filename=fname, file_type="video",
                        media_url=f"/api/media/videos/{fname}",
                        event_type=rec_info.get("recorder").event_type,
                        size_bytes=size,
                    )
            except Exception as e:
                print(f"Video finalize error: {e}")

        stop_all_for_mission(mission_id if mission else -1)

        # Close mission
        try:
            if mission:
                m = db.query(Mission).filter(Mission.id == mission.id).first()
                if m:
                    m.ended_at  = ist_now()
                    m.is_active = False
                    db.commit()
                    print(f"✅ Mission #{mission.id} ended")
        except Exception as e:
            print(f"Mission close error: {e}")
        finally:
            db.close()
            try: cap.release()
            except: pass