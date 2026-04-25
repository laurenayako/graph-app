from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session
from database import get_db
from models import Folder, Conversation

router = APIRouter(prefix="/folders", tags=["folders"])


class FolderCreate(BaseModel):
    name: str


class FolderRename(BaseModel):
    name: str


@router.get("")
def list_folders(db: Session = Depends(get_db)):
    folders = db.query(Folder).order_by(Folder.updated_at.desc()).all()
    return [
        {
            "id": f.id,
            "name": f.name,
            "created_at": f.created_at,
            "updated_at": f.updated_at,
        }
        for f in folders
    ]


@router.post("")
def create_folder(body: FolderCreate, db: Session = Depends(get_db)):
    folder = Folder(name=body.name)
    db.add(folder)
    db.commit()
    db.refresh(folder)
    return {"id": folder.id, "name": folder.name, "created_at": folder.created_at, "updated_at": folder.updated_at}


@router.put("/{folder_id}")
def rename_folder(folder_id: int, body: FolderRename, db: Session = Depends(get_db)):
    folder = db.get(Folder, folder_id)
    if not folder:
        raise HTTPException(status_code=404, detail="Folder not found")
    folder.name = body.name
    db.commit()
    return {"id": folder.id, "name": folder.name}


@router.delete("/{folder_id}")
def delete_folder(folder_id: int, delete_contents: bool = False, db: Session = Depends(get_db)):
    folder = db.get(Folder, folder_id)
    if not folder:
        raise HTTPException(status_code=404, detail="Folder not found")
    if delete_contents:
        db.delete(folder)
    else:
        # Detach conversations from folder, keep them as unfoldered
        db.query(Conversation).filter(Conversation.folder_id == folder_id).update({"folder_id": None})
        db.delete(folder)
    db.commit()
    return {"ok": True}
