from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session
from database import get_db
from models import Conversation

router = APIRouter(prefix="/conversations", tags=["conversations"])


class ConversationCreate(BaseModel):
    name: str
    folder_id: int | None = None


class ConversationUpdate(BaseModel):
    name: str | None = None
    folder_id: int | None = None


@router.get("")
def list_conversations(db: Session = Depends(get_db)):
    convs = db.query(Conversation).order_by(Conversation.updated_at.desc()).all()
    return [
        {
            "id": c.id,
            "name": c.name,
            "folder_id": c.folder_id,
            "created_at": c.created_at,
            "updated_at": c.updated_at,
        }
        for c in convs
    ]


@router.post("")
def create_conversation(body: ConversationCreate, db: Session = Depends(get_db)):
    conv = Conversation(name=body.name, folder_id=body.folder_id)
    db.add(conv)
    db.commit()
    db.refresh(conv)
    return {"id": conv.id, "name": conv.name, "folder_id": conv.folder_id, "created_at": conv.created_at, "updated_at": conv.updated_at}


@router.put("/{conv_id}")
def update_conversation(conv_id: int, body: ConversationUpdate, db: Session = Depends(get_db)):
    conv = db.get(Conversation, conv_id)
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    if body.name is not None:
        conv.name = body.name
    if body.folder_id is not None or "folder_id" in body.model_fields_set:
        conv.folder_id = body.folder_id
    db.commit()
    return {"id": conv.id, "name": conv.name, "folder_id": conv.folder_id}


@router.delete("/{conv_id}")
def delete_conversation(conv_id: int, db: Session = Depends(get_db)):
    conv = db.get(Conversation, conv_id)
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    db.delete(conv)
    db.commit()
    return {"ok": True}
