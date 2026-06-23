from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.services.drone_service import stream_mobile_camera

router = APIRouter()

active_connections: list[WebSocket] = []

@router.websocket("/stream")
async def websocket_stream(websocket: WebSocket):
    await websocket.accept()
    active_connections.append(websocket)
    print(f"Frontend connected. Total: {len(active_connections)}")

    try:
        await stream_mobile_camera(websocket)
    except WebSocketDisconnect:
        print("Frontend disconnected.")
    except Exception as e:
        print(f"WebSocket error: {e}")
    finally:
        if websocket in active_connections:
            active_connections.remove(websocket)

@router.post("/gps")
async def update_gps(lat: float, lng: float):
    """
    Real drone can POST its GPS coordinates here.
    Frontend receives via WebSocket stream.
    """
    return {"lat": lat, "lng": lng, "message": "GPS updated"}