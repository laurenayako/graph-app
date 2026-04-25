from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase

DATABASE_URL = "sqlite:///./graphapp.db"

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    from models import Folder, Conversation, Graph, UploadedFile  # noqa
    Base.metadata.create_all(bind=engine)
    # Safe migration: add style_config column if it doesn't exist yet
    with engine.connect() as conn:
        from sqlalchemy import text
        cols = [row[1] for row in conn.execute(text("PRAGMA table_info(graphs)")).fetchall()]
        if "style_config" not in cols:
            conn.execute(text("ALTER TABLE graphs ADD COLUMN style_config TEXT DEFAULT '{}'"))
            conn.commit()
