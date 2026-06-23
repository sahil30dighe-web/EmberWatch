from fastapi import APIRouter, UploadFile, File, HTTPException
from app.services.ml_service import predict_image, draw_boxes, update_confidence_threshold
from app.services.alert_service import trigger_alert
import numpy as np
import cv2

router = APIRouter()

@router.post("/predict")
async def predict(file: UploadFile = File(...)):
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")

    contents = await file.read()
    np_arr   = np.frombuffer(contents, np.uint8)
    image    = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)

    if image is None:
        raise HTTPException(status_code=400, detail="Could not decode image")

    result = predict_image(image)

    if result["send_alert"]:
        await trigger_alert("human_detected", result)

    return result

@router.post("/settings/confidence")
async def set_confidence(value: float):
    if value < 0.1 or value > 0.95:
        raise HTTPException(status_code=400, detail="Value must be between 0.1 and 0.95")
    update_confidence_threshold(value)
    return {"message": f"Confidence threshold updated to {value}"}