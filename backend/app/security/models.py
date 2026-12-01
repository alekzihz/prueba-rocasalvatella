"""Modelos ORM de identidad, sesiones y documentos."""

from datetime import datetime

from sqlalchemy import BigInteger, Boolean, DateTime, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.security.database import Base


class Usuario(Base):
    __tablename__ = "usuarios"

    empleado_id: Mapped[str] = mapped_column(String(80), primary_key=True)
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    rol: Mapped[str] = mapped_column(String(40))
    activo: Mapped[bool] = mapped_column(Boolean, default=True)
    primer_acceso: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")


class Sesion(Base):
    __tablename__ = "sesiones"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    empleado_id: Mapped[str] = mapped_column(ForeignKey("usuarios.empleado_id"))
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    creada_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    expira_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    revocada_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Documento(Base):
    __tablename__ = "documentos"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    tipo: Mapped[str] = mapped_column(String(20))
    nombre: Mapped[str] = mapped_column(String(255))
    sha256: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    ruta: Mapped[str] = mapped_column(String(1024))
    empleado_id: Mapped[str] = mapped_column(ForeignKey("usuarios.empleado_id"))
    estado: Mapped[str] = mapped_column(String(30), default="cargado")
    clasificacion: Mapped[str] = mapped_column(String(20), default="reservado", server_default="reservado")
    creado_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
