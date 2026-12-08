"""Máquina de estados del pedido (sección 9.1). El mapa vive solo acá.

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
