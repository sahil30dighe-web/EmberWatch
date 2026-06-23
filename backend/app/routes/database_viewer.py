from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.database import get_db
from app.auth import require_admin
from app.models import User, Mission, Detection, Alert, SuppressionEvent, ActionLog
from app.services.log_service import get_logs
from typing import Optional
import json

router = APIRouter()

ALLOWED_TABLES = [
    "users", "missions", "detections",
    "alerts", "suppression_events", "action_logs"
]

@router.get("/db/tables")
def list_tables(
    admin: User = Depends(require_admin),
    db:    Session = Depends(get_db)
):
    """List all available tables with row counts."""
    result = {}
    for table in ALLOWED_TABLES:
        try:
            count = db.execute(text(f"SELECT COUNT(*) FROM {table}")).scalar()
            result[table] = count
        except:
            result[table] = 0
    return result

@router.get("/db/table/{table_name}")
def get_table_data(
    table_name: str,
    limit:      int = 50,
    offset:     int = 0,
    admin:      User = Depends(require_admin),
    db:         Session = Depends(get_db)
):
    """Read-only table viewer. Returns rows as list of dicts."""
    if table_name not in ALLOWED_TABLES:
        return {"error": f"Table '{table_name}' not allowed"}

    try:
        # Get column names
        cols_result = db.execute(text(
            f"SELECT column_name, data_type FROM information_schema.columns "
            f"WHERE table_name = '{table_name}' ORDER BY ordinal_position"
        )).fetchall()
        columns = [{"name": r[0], "type": r[1]} for r in cols_result]

        # Get rows
        rows_result = db.execute(text(
            f"SELECT * FROM {table_name} ORDER BY id DESC LIMIT {limit} OFFSET {offset}"
        )).fetchall()

        # Get total count
        total = db.execute(text(f"SELECT COUNT(*) FROM {table_name}")).scalar()

        # Convert to list of dicts
        col_names = [c["name"] for c in columns]
        rows = []
        for row in rows_result:
            row_dict = {}
            for i, val in enumerate(row):
                if hasattr(val, 'isoformat'):
                    row_dict[col_names[i]] = val.isoformat()
                elif val is None:
                    row_dict[col_names[i]] = None
                else:
                    row_dict[col_names[i]] = str(val)
            rows.append(row_dict)

        return {
            "table":   table_name,
            "columns": columns,
            "rows":    rows,
            "total":   total,
            "limit":   limit,
            "offset":  offset
        }
    except Exception as e:
        return {"error": str(e)}

@router.get("/db/logs")
def get_action_logs(
    limit: int = 100,
    admin: User = Depends(require_admin),
    db:    Session = Depends(get_db)
):
    """Get all action logs."""
    logs = get_logs(db, limit)
    return [{
        "id":         l.id,
        "username":   l.username,
        "role":       l.role,
        "action":     l.action,
        "details":    json.loads(l.details) if l.details else None,
        "ip_address": l.ip_address,
        "timestamp":  l.timestamp.isoformat() if l.timestamp else None,
    } for l in logs]