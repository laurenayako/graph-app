import os
import pandas as pd
from fastapi import APIRouter, UploadFile, File, HTTPException, Depends
from sqlalchemy.orm import Session
from database import get_db
from models import UploadedFile

UPLOADS_DIR = os.path.join(os.path.dirname(__file__), "..", "uploads")
os.makedirs(UPLOADS_DIR, exist_ok=True)

router = APIRouter(prefix="/files", tags=["files"])

NULL_STRINGS = {"na", "n/a", "null", "none", "nan", ""}


def infer_column_types(df: pd.DataFrame) -> dict:
    col_types = {}
    for col in df.columns:
        series = df[col]
        original_dtype = str(series.dtype)
        if pd.api.types.is_integer_dtype(series):
            col_types[col] = {"type": "int", "coerced": False}
        elif pd.api.types.is_float_dtype(series):
            col_types[col] = {"type": "float", "coerced": False}
        elif original_dtype == "object":
            # Attempt coercion
            coerced = pd.to_numeric(series, errors="coerce")
            non_null = series.dropna()
            coercible = coerced.notna().sum()
            if coercible > 0 and coercible == len(non_null):
                if (coerced.dropna() % 1 == 0).all():
                    col_types[col] = {"type": "int", "coerced": True}
                else:
                    col_types[col] = {"type": "float", "coerced": True}
            else:
                col_types[col] = {"type": "str", "coerced": False}
        else:
            col_types[col] = {"type": "str", "coerced": False}
    return col_types


def count_na_rows(df: pd.DataFrame) -> int:
    null_mask = df.isnull()
    str_null_mask = df.apply(
        lambda col: col.astype(str).str.strip().str.lower().isin(NULL_STRINGS)
        if col.dtype == object else pd.Series([False] * len(col))
    )
    combined = null_mask | str_null_mask
    return int(combined.any(axis=1).sum())


@router.post("/upload")
async def upload_file(file: UploadFile = File(...), db: Session = Depends(get_db)):
    if not file.filename or not file.filename.endswith(".xlsx"):
        raise HTTPException(status_code=400, detail="Only .xlsx files are supported")

    save_path = os.path.join(UPLOADS_DIR, file.filename)
    # Avoid collisions
    base, ext = os.path.splitext(file.filename)
    counter = 1
    while os.path.exists(save_path):
        save_path = os.path.join(UPLOADS_DIR, f"{base}_{counter}{ext}")
        counter += 1

    contents = await file.read()
    with open(save_path, "wb") as f:
        f.write(contents)

    try:
        df = pd.read_excel(save_path)
    except Exception as e:
        os.remove(save_path)
        raise HTTPException(status_code=422, detail=f"Could not parse file: {e}")

    col_types = infer_column_types(df)
    na_count = count_na_rows(df)

    db_file = UploadedFile(filename=os.path.basename(save_path), local_path=save_path)
    db.add(db_file)
    db.commit()
    db.refresh(db_file)

    return {
        "id": db_file.id,
        "filename": db_file.filename,
        "columns": list(df.columns),
        "column_types": col_types,
        "na_row_count": na_count,
        "total_rows": len(df),
    }


@router.get("")
def list_files(db: Session = Depends(get_db)):
    files = db.query(UploadedFile).order_by(UploadedFile.uploaded_at.desc()).all()
    return [{"id": f.id, "filename": f.filename, "uploaded_at": f.uploaded_at} for f in files]


@router.get("/{file_id}/columns")
def get_columns(file_id: int, db: Session = Depends(get_db)):
    f = db.get(UploadedFile, file_id)
    if not f:
        raise HTTPException(status_code=404, detail="File not found")
    try:
        df = pd.read_excel(f.local_path)
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Could not read file: {e}")
    col_types = infer_column_types(df)
    na_count = count_na_rows(df)
    return {
        "columns": list(df.columns),
        "column_types": col_types,
        "na_row_count": na_count,
        "total_rows": len(df),
    }
