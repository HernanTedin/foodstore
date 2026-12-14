"""Productos: imagen (validación por contenido, tamaño y reemplazo) y baja lógica."""

import struct
import zlib
from collections.abc import Callable
from pathlib import Path

from fastapi.testclient import TestClient

from app.core.storage import PRODUCTOS_DIR
from tests.helpers import API


def _png() -> bytes:
    """Un PNG válido de 1×1 píxel, armado a mano."""
    def chunk(tipo: bytes, datos: bytes) -> bytes:
        return struct.pack(">I", len(datos)) + tipo + datos + struct.pack(">I", zlib.crc32(tipo + datos))

    ihdr = struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(b"\x00\xff\x00\x00")) + chunk(b"IEND", b"")


def _subir(admin: TestClient, producto_id: int, contenido: bytes, nombre: str = "foto.png"):  # noqa: ANN202
    return admin.post(f"{API}/productos/{producto_id}/imagen", files={"file": (nombre, contenido, "image/png")})


def test_subir_y_reemplazar_imagen_borra_la_anterior(admin: TestClient, crear_producto: Callable[..., dict]) -> None:
    prod = crear_producto(stock=0)
    primera = _subir(admin, prod["id"], _png())
    assert primera.status_code == 200
    url1 = primera.json()["imagen_url"]
    assert (PRODUCTOS_DIR / Path(url1).name).exists()

    segunda = _subir(admin, prod["id"], _png())
    assert segunda.status_code == 200
    url2 = segunda.json()["imagen_url"]
    assert url2 != url1
    assert (PRODUCTOS_DIR / Path(url2).name).exists()
    assert not (PRODUCTOS_DIR / Path(url1).name).exists()  # la anterior se borró del disco
    (PRODUCTOS_DIR / Path(url2).name).unlink()


def test_imagen_falsa_se_rechaza_aunque_diga_png(admin: TestClient, crear_producto: Callable[..., dict]) -> None:
    r = _subir(admin, crear_producto(stock=0)["id"], b"esto no es una imagen", "trucho.png")
    assert r.status_code == 422 and r.json()["code"] == "IMAGEN_TIPO_INVALIDO"


def test_imagen_de_mas_de_2_mb_se_rechaza(admin: TestClient, crear_producto: Callable[..., dict]) -> None:
    r = _subir(admin, crear_producto(stock=0)["id"], _png() + b"0" * (2 * 1024 * 1024))
    assert r.status_code == 422 and r.json()["code"] == "IMAGEN_MUY_GRANDE"


def test_baja_logica_oculta_del_catalogo(admin: TestClient, crear_producto: Callable[..., dict]) -> None:
    prod = crear_producto(stock=0)
    assert admin.delete(f"{API}/productos/{prod['id']}").status_code == 204
    publico = TestClient(admin.app)
    assert publico.get(f"{API}/productos/{prod['id']}").status_code == 404
    assert all(p["id"] != prod["id"] for p in publico.get(f"{API}/productos", params={"size": 100}).json()["items"])
    # El administrador lo sigue viendo, marcado como dado de baja.
    assert admin.get(f"{API}/productos/{prod['id']}").json()["deleted_at"] is not None
