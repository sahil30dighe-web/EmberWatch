from ultralytics import YOLO
import numpy as np
import cv2
import time
from pathlib import Path

MODEL_PATH = Path(__file__).parent.parent.parent / "model" / "best.pt"

CLASS_NAMES = {
    0: "fire(danger)",
    1: "fire(safe)",
    2: "human",
    3: "smoke"
}

CONFIDENCE_THRESHOLD = 0.5

CONFIRMATION_FRAMES = {
    "fire(danger)": 3,
    "human":        3,
    "smoke":        4,
    "fire(safe)":   1,
}

model            = None
detection_counter = {}
last_inference_ms = 0.0

def load_model():
    global model
    print(f"Loading YOLOv8 model from {MODEL_PATH}...")
    model = YOLO(str(MODEL_PATH))
    print("Model loaded successfully!")

def update_confidence_threshold(value: float):
    global CONFIDENCE_THRESHOLD
    CONFIDENCE_THRESHOLD = value
    print(f"✅ Confidence threshold updated to {value}")

def get_inference_time() -> float:
    return last_inference_ms

def predict_image(image: np.ndarray) -> dict:
    global detection_counter, last_inference_ms

    if model is None:
        raise RuntimeError("Model not loaded.")

    # ✅ Track inference time
    start             = time.time()
    results           = model(image, conf=CONFIDENCE_THRESHOLD, verbose=False)[0]
    last_inference_ms = round((time.time() - start) * 1000, 1)

    detections      = []
    labels_detected = set()

    for box in results.boxes:
        class_id   = int(box.cls[0])
        confidence = float(box.conf[0])
        label      = CLASS_NAMES.get(class_id, "unknown")
        x1, y1, x2, y2 = map(int, box.xyxy[0])

        detections.append({
            "label":      label,
            "confidence": round(confidence, 3),
            "bbox":       {"x1": x1, "y1": y1, "x2": x2, "y2": y2}
        })
        labels_detected.add(label)

    confirmed_labels = set()
    for label in CLASS_NAMES.values():
        if label in labels_detected:
            detection_counter[label] = detection_counter.get(label, 0) + 1
        else:
            detection_counter[label] = 0

        required = CONFIRMATION_FRAMES.get(label, 3)
        if detection_counter.get(label, 0) >= required:
            confirmed_labels.add(label)

    if "fire(danger)" in confirmed_labels:
        status = "fire_detected"
    elif "smoke" in confirmed_labels:
        status = "smoke_detected"
    elif "human" in confirmed_labels:
        status = "human_detected"
    elif "fire(safe)" in confirmed_labels:
        status = "safe"
    else:
        status = "safe"

    return {
        "status":               status,
        "detections":           detections,
        "confirmed_labels":     list(confirmed_labels),
        "trigger_extinguisher": "fire(danger)" in confirmed_labels,
        "send_alert":           "human" in confirmed_labels,
        "inference_ms":         last_inference_ms
    }

def draw_boxes(image: np.ndarray, detections: list) -> np.ndarray:
    COLOR_MAP = {
        "fire(danger)": (0, 0, 255),
        "fire(safe)":   (0, 255, 0),
        "smoke":        (128, 128, 128),
        "human":        (0, 165, 255),
    }

    for det in detections:
        label = det["label"]
        conf  = det["confidence"]
        b     = det["bbox"]
        color = COLOR_MAP.get(label, (255, 255, 255))

        cv2.rectangle(image, (b["x1"], b["y1"]), (b["x2"], b["y2"]), color, 2)
        cv2.putText(
            image,
            f"{label} {conf:.0%}",
            (b["x1"], b["y1"] - 8),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.6, color, 2
        )
    return image