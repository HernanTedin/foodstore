"""Límite de intentos fallidos de login (sección 5.4).

Más de 5 intentos fallidos desde la misma IP en 15 minutos → 429 con Retry-After.
Usa `limits`, el motor que trae slowapi: slowapi por sí solo cuenta TODOS los pedidos,
y la consigna pide contar solo los fallidos, así que se registran a mano.

Los contadores viven en memoria: se reinician al reiniciar el servidor y no se
comparten entre varios procesos (para eso se usaría Redis como almacenamiento).
"""

import time

from fastapi import Request
from limits import parse
from limits.storage import MemoryStorage
from limits.strategies import MovingWindowRateLimiter

from app.core.errors import DomainError

LIMITE_LOGIN = parse("5/15minutes")
_storage = MemoryStorage()
_limiter = MovingWindowRateLimiter(_storage)


class TooManyRequestsError(DomainError):
    status_code = 429
    code = "TOO_MANY_ATTEMPTS"

    def __init__(self, detail: str, retry_after: int):
        super().__init__(detail)
        self.retry_after = retry_after


def ip_de(request: Request) -> str:
    """IP de quien hace el pedido.

    No se lee X-Forwarded-For a mano (lo puede falsear cualquiera). Detrás de Nginx (Docker),
    uvicorn corre con --proxy-headers y es él quien reemplaza request.client por la IP real
    que informa el proxy; el backend no publica puertos, así que solo Nginx le puede hablar.
    """
    return request.client.host if request.client else "desconocida"


def verificar_login(ip: str) -> None:
    """Si esa IP ya acumuló 5 fallos en la ventana, corta con 429 antes de mirar la contraseña."""
    if not _limiter.test(LIMITE_LOGIN, "login", ip):
        reinicio = _limiter.get_window_stats(LIMITE_LOGIN, "login", ip).reset_time
        segundos = max(1, int(reinicio - time.time()))
        minutos = (segundos + 59) // 60
        raise TooManyRequestsError(
            f"Demasiados intentos fallidos. Probá de nuevo en {minutos} {'minuto' if minutos == 1 else 'minutos'}.",
            retry_after=segundos,
        )


def registrar_fallo_login(ip: str) -> None:
    _limiter.hit(LIMITE_LOGIN, "login", ip)


def reiniciar() -> None:
    """Borra todos los contadores (para los tests)."""
    _storage.reset()
