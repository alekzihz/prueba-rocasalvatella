"""Permisos de negocio independientes de transporte e infraestructura."""

ROLES_CONSULTA = frozenset({"solicitante", "comprador", "legal", "responsable"})
ROLES_CONSULTA_RESERVADA = frozenset({"comprador", "legal", "responsable"})


def puede_consultar(rol: str) -> bool:
    return rol in ROLES_CONSULTA


def puede_consultar_reservado(rol: str) -> bool:
    return rol in ROLES_CONSULTA_RESERVADA


def puede_visualizar_documentos(rol: str) -> bool:
    return rol in ROLES_CONSULTA_RESERVADA


def puede_aprobar(rol: str, tipo: str) -> bool:
    return (tipo == "compra" and rol == "comprador") or (tipo == "legal" and rol == "legal")
