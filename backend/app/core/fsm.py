"""Máquinas de estados: pedido (sección 9.1) y orden de producción (8.3). Los mapas viven solo acá.

El Service consulta `puede_pasar` antes de cada cambio de estado.
"""

TRANSICIONES: dict[str, frozenset[str]] = {
    "PENDIENTE": frozenset({"CONFIRMADO", "CANCELADO"}),
    "CONFIRMADO": frozenset({"EN_PREPARACION", "CANCELADO"}),
    "EN_PREPARACION": frozenset({"EN_CAMINO", "CANCELADO"}),
    "EN_CAMINO": frozenset({"ENTREGADO", "CANCELADO"}),
    # Estados terminales (RN-01): no tienen transiciones de salida.
    "ENTREGADO": frozenset(),
    "CANCELADO": frozenset(),
}


def es_terminal(estado: str) -> bool:
    return not TRANSICIONES.get(estado)


def puede_pasar(desde: str, hacia: str) -> bool:
    return hacia in TRANSICIONES.get(desde, frozenset())


# --------------------------------------------------- órdenes de producción (8.3)
TRANSICIONES_ORDEN: dict[str, frozenset[str]] = {
    "PLANIFICADA": frozenset({"EN_PROCESO", "CANCELADA"}),
    "EN_PROCESO": frozenset({"COMPLETADA", "CANCELADA"}),
    "COMPLETADA": frozenset(),
    "CANCELADA": frozenset(),
}


def orden_puede_pasar(desde: str, hacia: str) -> bool:
    return hacia in TRANSICIONES_ORDEN.get(desde, frozenset())
