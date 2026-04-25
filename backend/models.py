from datetime import datetime, timezone
from sqlalchemy import Integer, String, DateTime, ForeignKey, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship
from database import Base


def now():
    return datetime.now(timezone.utc)


class Folder(Base):
    __tablename__ = "folders"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=now, onupdate=now)

    conversations: Mapped[list["Conversation"]] = relationship(
        "Conversation", back_populates="folder", cascade="all, delete-orphan"
    )


class Conversation(Base):
    __tablename__ = "conversations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String, nullable=False)
    folder_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("folders.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=now, onupdate=now)

    folder: Mapped["Folder | None"] = relationship("Folder", back_populates="conversations")
    graphs: Mapped[list["Graph"]] = relationship(
        "Graph", back_populates="conversation", cascade="all, delete-orphan"
    )


class Graph(Base):
    __tablename__ = "graphs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    conversation_id: Mapped[int] = mapped_column(Integer, ForeignKey("conversations.id"), nullable=False)
    file_id: Mapped[int] = mapped_column(Integer, ForeignKey("uploaded_files.id"), nullable=False)
    chart_type: Mapped[str] = mapped_column(String, nullable=False)
    x_column: Mapped[str] = mapped_column(String, nullable=False)
    y_columns: Mapped[list] = mapped_column(JSON, nullable=False)
    title: Mapped[str] = mapped_column(String, default="")
    x_label: Mapped[str] = mapped_column(String, default="")
    y_label: Mapped[str] = mapped_column(String, default="")
    column_config: Mapped[dict] = mapped_column(JSON, default=dict)
    style_config: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=now, onupdate=now)

    conversation: Mapped["Conversation"] = relationship("Conversation", back_populates="graphs")
    file: Mapped["UploadedFile"] = relationship("UploadedFile")


class UploadedFile(Base):
    __tablename__ = "uploaded_files"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    filename: Mapped[str] = mapped_column(String, nullable=False)
    local_path: Mapped[str] = mapped_column(String, nullable=False)
    uploaded_at: Mapped[datetime] = mapped_column(DateTime, default=now)
