"""Motor SQLAlchemy y ciclo de vida de sesiones por petición."""

from collections.abc import Iterator
import os

from sqlalchemy import URL, create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker


class Base(DeclarativeBase):
    """Base de los modelos de persistencia."""


def _url() -> URL:
    return URL.create(
        "postgresql+psycopg",
        username=os.environ["POSTGRES_USER"],
        password=os.environ["POSTGRES_PASSWORD"],
        host=os.environ.get("POSTGRES_HOST", "localhost"),
        port=int(os.environ.get("POSTGRES_PORT", "5432")),
        database=os.environ["POSTGRES_DB"],
    )


engine = create_engine(_url(), pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)


def obtener_sesion() -> Iterator[Session]:
    with SessionLocal() as session:
        yield session


def inicializar_esquema() -> None:
    from app.security.models import Base as ModelBase

    ModelBase.metadata.create_all(engine)
