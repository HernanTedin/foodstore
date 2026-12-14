"""Constantes y armadores de datos que usan varios tests."""

import uuid
from typing import Any

API = "/api/v1"
PASSWORD = "Clave-Segura-2026!"

# Puntos de la zona de entrega del seed (Tunuyán) y uno afuera (Mendoza capital).
DENTRO_DE_ZONA = (-33.570, -69.015)
FUERA_DE_ZONA = (-32.889, -68.846)


def clave() -> dict[str, str]:
    """Cabecera Idempotency-Key nueva."""
    return {"Idempotency-Key": f"test-{uuid.uuid4()}"}


def pedido(producto_id: int, cantidad: int = 1, **extra: Any) -> dict[str, Any]:
    """Cuerpo de POST /pedidos con una sola línea."""
    return {
        "items": [{"producto_id": producto_id, "cantidad": cantidad, "exclusiones": extra.pop("exclusiones", [])}],
        "forma_pago_codigo": extra.pop("forma_pago_codigo", "EFECTIVO"),
        "direccion_id": extra.pop("direccion_id", None),
        **extra,
    }
