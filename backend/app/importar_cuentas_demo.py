"""Comando explícito para crear las cuentas demo sin restablecer las existentes."""

import json
import os
from pathlib import Path
from sqlalchemy.exc import SQLAlchemyError

from app.adapters.outbound.cuentas_demo import CuentasPostgres, EmpleadosERP
from app.application.cuentas_demo import CuentaDemo, ImportadorCuentas
from app.security.database import SessionLocal


def main() -> int:
    ruta = Path(os.environ.get("BREZO_USUARIOS_ARCHIVO", Path(__file__).resolve().parents[1] / "data_usuarios/usuarios.json"))
    try:
        registros = json.loads(ruta.read_text(encoding="utf-8"))["usuarios"]
        cuentas = [CuentaDemo(str(r["empleado_id"]), str(r["email"]).strip().casefold(), str(r["rol"]))
                   for r in registros]
        if (len(cuentas) != 4 or len({c.email for c in cuentas}) != 4
                or len({c.empleado_id for c in cuentas}) != 4
                or any(not c.empleado_id or "@" not in c.email or c.rol not in {"solicitante", "comprador", "legal"} for c in cuentas)
                or any(c.email == "responsable@brezo.com" or c.empleado_id == "E-05" for c in cuentas)):
            raise ValueError("El archivo debe contener las cuatro cuentas ERP sin la cuenta local responsable")
        cuentas.append(CuentaDemo("E-05", "responsable@brezo.com", "responsable"))
        importador = ImportadorCuentas(EmpleadosERP(os.environ["ERP_BASE_URL"], os.environ["ERP_API_KEY"]),
                                        CuentasPostgres(SessionLocal))
        creadas, existentes, rechazadas = importador.importar(cuentas, os.environ["BREZO_PASSWORD_INICIAL"])
    except (OSError, KeyError, TypeError, ValueError, SQLAlchemyError):
        print("No se pudo importar: revise el archivo y la configuración sin publicar credenciales.")
        return 1
    print(f"Creadas: {creadas}; ya existentes: {existentes}; no validadas en ERP: {rechazadas}.")
    return 1 if rechazadas else 0


if __name__ == "__main__":
    raise SystemExit(main())
