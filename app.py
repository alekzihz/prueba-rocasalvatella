"""ERP simulado de Brezo (compras).

API REST mínima que imita al ERP corporativo del cliente. Se autentica con una clave
de sistema (cabecera X-API-Key), igual que la integración real: el ERP no sabe qué
usuario final está detrás de cada llamada ni aplica la política de compras.
Los datos viven en memoria y se reinician al arrancar.

Arranque:  uvicorn app:app --port 8100
"""
from __future__ import annotations

import asyncio
import json
import os
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Literal, Optional

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

API_KEY = os.getenv("ERP_API_KEY", "dev-key-cambiar")
FAIL_RATE = float(os.getenv("ERP_FAIL_RATE", "0.05"))
MAX_LATENCY_MS = int(os.getenv("ERP_MAX_LATENCY_MS", "400"))
DATA_DIR = Path(os.getenv("ERP_DATA_DIR", Path(__file__).parent / "data"))

Estado = Literal["registrada", "pendiente_aprobacion", "aprobada", "rechazada"]
Tipo = Literal["puntual", "recurrente_anual"]


class Aprobacion(BaseModel):
    empleado_id: str
    rol: str
    fecha: Optional[datetime] = None


class SolicitudIn(BaseModel):
    sociedad_id: str
    proveedor_id: str
    solicitante_id: str
    descripcion: str = Field(min_length=3, max_length=500)
    importe_sin_iva: float = Field(gt=0)
    centro_coste: str
    tipo: Tipo = "puntual"
    estado: Estado = "registrada"
    aprobaciones: list[Aprobacion] = []


class SolicitudPatch(BaseModel):
    estado: Optional[Estado] = None
    aprobacion: Optional[Aprobacion] = None
    comentario: Optional[str] = Field(default=None, max_length=500)


class Store:
    def __init__(self) -> None:
        self.sociedades: dict[str, dict] = {}
        self.centros: dict[str, dict] = {}
        self.empleados: dict[str, dict] = {}
        self.proveedores: dict[str, dict] = {}
        self.solicitudes: dict[str, dict] = {}
        self._seq = 0

    def next_id(self) -> str:
        self._seq += 1
        return f"S-{self._seq:04d}"

    def load(self, data_dir: Path) -> None:
        now = datetime.now(timezone.utc)
        for path in sorted(data_dir.glob("*.json")):
            data = json.loads(path.read_text(encoding="utf-8"))
            for s in data.get("sociedades", []):
                self.sociedades[s["id"]] = s
            for c in data.get("centros_coste", []):
                self.centros[c["id"]] = c
            for e in data.get("empleados", []):
                self.empleados[e["id"]] = e
            for p in data.get("proveedores", []):
                self.proveedores[p["id"]] = p
            for s in data.get("solicitudes", []):
                s = dict(s)
                creada = now - timedelta(days=s.pop("hace_dias", 0))
                sid = self.next_id()
                aprob = [dict(a, fecha=a.get("fecha") or creada.isoformat()) for a in s.pop("aprobaciones", [])]
                self.solicitudes[sid] = dict(s, id=sid, creada_en=creada.isoformat(), aprobaciones=aprob, historial=[])


store = Store()
store.load(DATA_DIR)

app = FastAPI(title="ERP Brezo (simulado)", version="1.0.0",
              description="ERP simulado para el caso práctico. Clave de sistema en X-API-Key.")


@app.middleware("http")
async def realismo(request: Request, call_next):
    """El ERP real es lento a ratos y a veces devuelve 503."""
    if request.url.path.startswith(("/docs", "/openapi", "/salud")):
        return await call_next(request)
    if MAX_LATENCY_MS:
        await asyncio.sleep(random.uniform(0, MAX_LATENCY_MS) / 1000)
    if random.random() < FAIL_RATE:
        return JSONResponse(status_code=503, content={"detail": "ERP temporalmente no disponible"},
                            headers={"Retry-After": "2"})
    return await call_next(request)


def auth(x_api_key: str = Header(...)) -> None:
    if x_api_key != API_KEY:
        raise HTTPException(status_code=401, detail="Clave de API no válida")


def _404(kind: str, id_: str):
    raise HTTPException(status_code=404, detail=f"{kind} {id_} no existe")


@app.get("/salud")
def salud():
    return {"estado": "ok"}


@app.get("/sociedades", dependencies=[Depends(auth)])
def sociedades():
    return list(store.sociedades.values())


@app.get("/centros-coste", dependencies=[Depends(auth)])
def centros_coste(sociedad_id: Optional[str] = None):
    return [c for c in store.centros.values() if not sociedad_id or c["sociedad_id"] == sociedad_id]


@app.get("/empleados", dependencies=[Depends(auth)])
def empleados(sociedad_id: Optional[str] = None):
    return [e for e in store.empleados.values() if not sociedad_id or e["sociedad_id"] == sociedad_id]


@app.get("/empleados/{empleado_id}", dependencies=[Depends(auth)])
def empleado(empleado_id: str):
    return store.empleados.get(empleado_id) or _404("Empleado", empleado_id)


@app.get("/proveedores", dependencies=[Depends(auth)])
def proveedores(sociedad_id: Optional[str] = None, q: Optional[str] = Query(default=None, description="Texto en nombre o CIF")):
    out = [p for p in store.proveedores.values() if not sociedad_id or p["sociedad_id"] == sociedad_id]
    if q:
        ql = q.lower()
        out = [p for p in out if ql in p["nombre"].lower() or ql in p["cif"].lower()]
    return out


@app.get("/proveedores/{proveedor_id}", dependencies=[Depends(auth)])
def proveedor(proveedor_id: str):
    return store.proveedores.get(proveedor_id) or _404("Proveedor", proveedor_id)


@app.get("/solicitudes", dependencies=[Depends(auth)])
def solicitudes(sociedad_id: Optional[str] = None, proveedor_id: Optional[str] = None,
                solicitante_id: Optional[str] = None, estado: Optional[Estado] = None,
                desde: Optional[datetime] = Query(default=None, description="ISO 8601, filtra por fecha de creación")):
    out = list(store.solicitudes.values())
    if sociedad_id:
        out = [s for s in out if s["sociedad_id"] == sociedad_id]
    if proveedor_id:
        out = [s for s in out if s["proveedor_id"] == proveedor_id]
    if solicitante_id:
        out = [s for s in out if s["solicitante_id"] == solicitante_id]
    if estado:
        out = [s for s in out if s["estado"] == estado]
    if desde:
        if desde.tzinfo is None:
            desde = desde.replace(tzinfo=timezone.utc)
        out = [s for s in out if datetime.fromisoformat(s["creada_en"]) >= desde]
    return sorted(out, key=lambda s: s["creada_en"], reverse=True)


@app.get("/solicitudes/{solicitud_id}", dependencies=[Depends(auth)])
def solicitud(solicitud_id: str):
    return store.solicitudes.get(solicitud_id) or _404("Solicitud", solicitud_id)


@app.post("/solicitudes", status_code=201, dependencies=[Depends(auth)])
def crear_solicitud(body: SolicitudIn):
    # Solo validación de integridad referencial: el ERP no aplica la política de compras.
    if body.sociedad_id not in store.sociedades:
        _404("Sociedad", body.sociedad_id)
    prov = store.proveedores.get(body.proveedor_id) or _404("Proveedor", body.proveedor_id)
    if prov["sociedad_id"] != body.sociedad_id:
        raise HTTPException(status_code=422, detail="El proveedor no pertenece a esa sociedad")
    if body.solicitante_id not in store.empleados:
        _404("Empleado", body.solicitante_id)
    if body.centro_coste not in store.centros:
        _404("Centro de coste", body.centro_coste)
    now = datetime.now(timezone.utc)
    sid = store.next_id()
    data = body.model_dump(mode="json")
    data["aprobaciones"] = [dict(a, fecha=a.get("fecha") or now.isoformat()) for a in data["aprobaciones"]]
    store.solicitudes[sid] = dict(data, id=sid, creada_en=now.isoformat(), historial=[])
    return store.solicitudes[sid]


@app.patch("/solicitudes/{solicitud_id}", dependencies=[Depends(auth)])
def actualizar_solicitud(solicitud_id: str, body: SolicitudPatch):
    s = store.solicitudes.get(solicitud_id) or _404("Solicitud", solicitud_id)
    now = datetime.now(timezone.utc).isoformat()
    if body.aprobacion:
        if body.aprobacion.empleado_id not in store.empleados:
            _404("Empleado", body.aprobacion.empleado_id)
        a = body.aprobacion.model_dump(mode="json")
        a["fecha"] = a.get("fecha") or now
        s["aprobaciones"].append(a)
    if body.estado:
        s["historial"].append({"fecha": now, "de": s["estado"], "a": body.estado, "comentario": body.comentario})
        s["estado"] = body.estado
    return s
