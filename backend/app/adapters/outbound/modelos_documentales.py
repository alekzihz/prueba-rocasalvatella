"""Modelos ORM documentales; el esquema se gestiona mediante migraciones."""

from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import BigInteger, Boolean, Date, DateTime, ForeignKey, Numeric, String, Text, UniqueConstraint, func, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import UserDefinedType

from app.security.database import Base
from app.security.models import Documento, Usuario  # registra los destinos de las claves foráneas


class Vector384(UserDefinedType):
    cache_ok = True

    def get_col_spec(self, **kw):
        return "vector(384)"


class FragmentoRAG(Base):
    __tablename__ = "fragmentos_rag"
    __table_args__ = (UniqueConstraint("documento_id", "posicion"),)

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    documento_id: Mapped[int] = mapped_column(ForeignKey("documentos.id", ondelete="CASCADE"))
    pagina: Mapped[int] = mapped_column()
    posicion: Mapped[int] = mapped_column()
    texto: Mapped[str] = mapped_column(Text)
    embedding: Mapped[object] = mapped_column(Vector384())
    modelo_embedding: Mapped[str] = mapped_column(String(255))
    version_pipeline: Mapped[str] = mapped_column(String(100))


class ContratoExtraido(Base):
    __tablename__ = "contratos_extraidos"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    documento_id: Mapped[int] = mapped_column(ForeignKey("documentos.id", ondelete="CASCADE"), unique=True)
    proveedor: Mapped[str | None] = mapped_column(Text)
    cif: Mapped[str | None] = mapped_column(Text)
    objeto: Mapped[str | None] = mapped_column(Text)
    importe_anual_sin_iva: Mapped[Decimal | None] = mapped_column(Numeric)
    fecha_inicio: Mapped[date | None] = mapped_column(Date)
    fecha_fin: Mapped[date | None] = mapped_column(Date)
    renovacion_automatica: Mapped[bool | None] = mapped_column(Boolean)
    penalizaciones: Mapped[str | None] = mapped_column(Text)
    referencias_fuente: Mapped[dict] = mapped_column(JSONB, server_default=text("'{}'::jsonb"))
    estado_revision: Mapped[str] = mapped_column(String(30), server_default="pendiente")


class Conversacion(Base):
    __tablename__ = "conversaciones"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    empleado_id: Mapped[str] = mapped_column(ForeignKey("usuarios.empleado_id"))
    email: Mapped[str] = mapped_column(Text)
    pregunta: Mapped[str] = mapped_column(Text)
    respuesta: Mapped[str] = mapped_column(Text)
    citas: Mapped[list] = mapped_column(JSONB, server_default=text("'[]'::jsonb"))
    creado_en: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
