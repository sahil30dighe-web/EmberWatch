from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.services.ml_service import load_model
from app.database import init_db
from app.routes import predict, stream, alerts, settings
from app.routes import auth_routes, analytics, suppression, database_viewer, reports, media

app = FastAPI(
    title       = "Fire Detection System API",
    description = "UAV-based real-time fire detection, suppression and recording system",
    version     = "5.1.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins     = ["*"],
    allow_credentials = True,
    allow_methods     = ["*"],
    allow_headers     = ["*"],
)

@app.on_event("startup")
async def startup_event():
    init_db()
    load_model()

app.include_router(predict.router,         prefix="/api")
app.include_router(stream.router,          prefix="/api")
app.include_router(alerts.router,          prefix="/api")
app.include_router(settings.router,        prefix="/api")
app.include_router(auth_routes.router,            prefix="/api")
app.include_router(analytics.router,       prefix="/api")
app.include_router(suppression.router,     prefix="/api")
app.include_router(database_viewer.router, prefix="/api")
app.include_router(reports.router,         prefix="/api")
app.include_router(media.router,           prefix="/api")

@app.get("/")
def root():
    return {
        "message": "Fire Detection & Suppression System API",
        "version": "5.1.0",
        "status":  "running"
    }