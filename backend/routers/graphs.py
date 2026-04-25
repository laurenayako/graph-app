import numpy as np
import pandas as pd
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy.orm.attributes import flag_modified
from database import get_db
from models import Graph, UploadedFile

router = APIRouter(prefix="/graphs", tags=["graphs"])

NULL_STRINGS = {"na", "n/a", "null", "none", "nan", ""}


class GraphCreate(BaseModel):
    conversation_id: int
    file_id: int
    chart_type: str
    x_column: str
    y_columns: list[str]
    title: str = ""
    x_label: str = ""
    y_label: str = ""
    column_config: dict = {}
    style_config: dict = {}


class GraphUpdate(BaseModel):
    file_id: int | None = None
    chart_type: str | None = None
    x_column: str | None = None
    y_columns: list[str] | None = None
    title: str | None = None
    x_label: str | None = None
    y_label: str | None = None
    column_config: dict | None = None
    style_config: dict | None = None


def _load_clean_df(file: UploadedFile, x_col: str, y_cols: list[str], remove_outliers: bool) -> pd.DataFrame:
    df = pd.read_excel(file.local_path)
    cols = [x_col] + y_cols
    df = df[cols].copy()

    # Remove NA rows
    null_mask = df.isnull()
    str_null_mask = df.apply(
        lambda col: col.astype(str).str.strip().str.lower().isin(NULL_STRINGS)
        if col.dtype == object else pd.Series([False] * len(col))
    )
    df = df[~(null_mask | str_null_mask).any(axis=1)]

    # Coerce numeric strings
    for col in cols:
        if df[col].dtype == object:
            coerced = pd.to_numeric(df[col], errors="coerce")
            if coerced.notna().all():
                df[col] = coerced

    if remove_outliers:
        for col in y_cols:
            if pd.api.types.is_numeric_dtype(df[col]):
                q1 = df[col].quantile(0.25)
                q3 = df[col].quantile(0.75)
                iqr = q3 - q1
                lower = q1 - 1.5 * iqr
                upper = q3 + 1.5 * iqr
                df = df[(df[col] >= lower) & (df[col] <= upper)]

    return df


@router.get("")
def list_graphs(conversation_id: int, db: Session = Depends(get_db)):
    graphs = (
        db.query(Graph)
        .filter(Graph.conversation_id == conversation_id)
        .order_by(Graph.created_at.asc())
        .all()
    )
    return [_graph_dict(g) for g in graphs]


@router.post("")
def create_graph(body: GraphCreate, db: Session = Depends(get_db)):
    graph = Graph(**body.model_dump())
    db.add(graph)
    db.commit()
    db.refresh(graph)
    return _graph_dict(graph)


@router.put("/{graph_id}")
def update_graph(graph_id: int, body: GraphUpdate, db: Session = Depends(get_db)):
    graph = db.get(Graph, graph_id)
    if not graph:
        raise HTTPException(status_code=404, detail="Graph not found")
    updates = body.model_dump(exclude_none=True)
    for field, value in updates.items():
        setattr(graph, field, value)
    for json_field in ("y_columns", "column_config", "style_config"):
        if json_field in updates:
            flag_modified(graph, json_field)
    db.commit()
    db.refresh(graph)
    return _graph_dict(graph)


@router.delete("/{graph_id}")
def delete_graph(graph_id: int, db: Session = Depends(get_db)):
    graph = db.get(Graph, graph_id)
    if not graph:
        raise HTTPException(status_code=404, detail="Graph not found")
    db.delete(graph)
    db.commit()
    return {"ok": True}


@router.get("/{graph_id}/data")
def get_graph_data(graph_id: int, remove_outliers: bool = False, db: Session = Depends(get_db)):
    graph = db.get(Graph, graph_id)
    if not graph:
        raise HTTPException(status_code=404, detail="Graph not found")

    file = db.get(UploadedFile, graph.file_id)
    if not file:
        raise HTTPException(status_code=404, detail="File not found")

    try:
        df = _load_clean_df(file, graph.x_column, graph.y_columns, remove_outliers)
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Could not process data: {e}")

    result = {"x": df[graph.x_column].tolist(), "y": {}}
    for col in graph.y_columns:
        result["y"][col] = df[col].tolist()

    y_all = []
    for col in graph.y_columns:
        y_all.extend(result["y"][col])
    if y_all:
        result["y_min"] = float(np.min(y_all))
        result["y_max"] = float(np.max(y_all))

    return result


def _graph_dict(g: Graph) -> dict:
    return {
        "id": g.id,
        "conversation_id": g.conversation_id,
        "file_id": g.file_id,
        "chart_type": g.chart_type,
        "x_column": g.x_column,
        "y_columns": g.y_columns,
        "title": g.title,
        "x_label": g.x_label,
        "y_label": g.y_label,
        "column_config": g.column_config,
        "style_config": g.style_config or {},
        "created_at": g.created_at,
        "updated_at": g.updated_at,
    }
