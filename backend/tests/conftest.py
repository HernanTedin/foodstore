"""Configuración de los tests.

Los tests corren contra una base PostgreSQL DE PRUEBA, separada de la de desarrollo:
`foodstore_test`, en el mismo servidor que DATABASE_URL (el contenedor de Docker).
Se borra y se vuelve a crear en cada corrida, se migra con Alembic y se carga el seed.

Uso (desde la carpeta backend, con Docker levantado):
    pytest
    pytest --cov=app.modules.pedidos --cov=app.modules.pagos --cov=app.modules.auth --cov-report=term-missing

Para usar otro servidor: variable de entorno TEST_DATABASE_URL.
"""

import os
import tempfile
import uuid
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit, urlunsplit

import psycopg
import pytest
from dotenv import dotenv_values

BACKEND = Path(__file__).resolve().parents[1]


def _con_base(url: str, nombre: str) -> str:
    """La misma URL de conexión, apuntando a otra base de datos."""
    partes = urlsplit(url)
    return urlunsplit(partes._replace(path=f"/{nombre}"))


def _url_de_prueba() -> str:
    url = os.environ.get("TEST_DATABASE_URL")
    if not url:
        base = os.environ.get("DATABASE_URL") or dotenv_values(BACKEND / ".env").get("DATABASE_URL")
        if not base:
            raise RuntimeError("Falta DATABASE_URL en backend/.env (o TEST_DATABASE_URL)")
        url = _con_base(base, "foodstore_test")
    return url.replace("postgresql+psycopg://", "postgresql://", 1)


def _recrear_base(url: str) -> None:
    """DROP + CREATE de la base de prueba, conectándose a la base 'postgres' del mismo servidor."""
    nombre = urlsplit(url).path.lstrip("/")
    if nombre in {"foodstore", "postgres", ""}:
        raise RuntimeError("Por seguridad, la base de prueba no puede llamarse como la de desarrollo")
    with psycopg.connect(_con_base(url, "postgres"), autocommit=True) as conn:
        conn.execute(f'DROP DATABASE IF EXISTS "{nombre}" WITH (FORCE)')
        conn.execute(f'CREATE DATABASE "{nombre}"')


# Esto corre ANTES de importar la app: la configuración se lee al importar.
URL_PRUEBA = _url_de_prueba()
_recrear_base(URL_PRUEBA)
os.environ["DATABASE_URL"] = URL_PRUEBA
os.environ.setdefault("SECRET_KEY", "clave-solo-para-tests-0123456789abcdef")
os.environ["ENVIRONMENT"] = "test"
# Las imágenes que suben los tests van a una carpeta temporal, no a backend/media.
os.environ["MEDIA_DIR"] = tempfile.mkdtemp(prefix="foodstore-test-media-")

from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.core import rate_limit  # noqa: E402
from app.db.seed import ADMIN_EMAIL, ADMIN_PASSWORD, run as seed  # noqa: E402
from app.main import app  # noqa: E402

from tests.helpers import API, PASSWORD  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def base_de_datos() -> None:
    """Migraciones + seed, una vez por corrida."""
    cfg = Config(str(BACKEND / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND / "alembic"))
    command.upgrade(cfg, "head")
    seed()


@pytest.fixture(autouse=True)
def sin_limite_de_login() -> Iterator[None]:
    """Cada test arranca con el contador de intentos fallidos en cero."""
    rate_limit.reiniciar()
    yield
    rate_limit.reiniciar()


@pytest.fixture(scope="session")
def admin(base_de_datos: None) -> TestClient:
    c = TestClient(app)
    r = c.post(f"{API}/auth/token", data={"username": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, r.text
    return c


@pytest.fixture(scope="session", autouse=True)
def local_abierto(admin: TestClient) -> None:
    """Abre el local todo el día, todos los días: los tests no dependen de la hora a la que corren."""
    franjas = [{"dia_semana": d, "hora_apertura": "00:00:00", "hora_cierre": "23:59:59"} for d in range(7)]
    assert admin.put(f"{API}/config/horarios", json=franjas).status_code == 200


@pytest.fixture
def nuevo_cliente() -> Callable[..., TestClient]:
    """Fábrica: registra un cliente con email único y devuelve un TestClient ya logueado."""

    def crear(telefono: str | None = None) -> TestClient:
        c = TestClient(app)
        email = f"cliente-{uuid.uuid4().hex[:10]}@test.com"
        datos = {"nombre": "Ana", "apellido": "Prueba", "email": email, "password": PASSWORD, "telefono": telefono}
        assert c.post(f"{API}/auth/register", json=datos).status_code == 201
        assert c.post(f"{API}/auth/token", data={"username": email, "password": PASSWORD}).status_code == 200
        c.email = email  # type: ignore[attr-defined]
        return c

    return crear


@pytest.fixture
def cliente(nuevo_cliente: Callable[..., TestClient]) -> TestClient:
    return nuevo_cliente()


@pytest.fixture(scope="session")
def categoria(admin: TestClient) -> dict[str, Any]:
    r = admin.post(f"{API}/categorias", json={"nombre": f"Cat {uuid.uuid4().hex[:6]}"})
    assert r.status_code == 201, r.text
    return r.json()


@pytest.fixture
def crear_producto(admin: TestClient, categoria: dict[str, Any]) -> Callable[..., dict[str, Any]]:
    """Fábrica: producto activo con el stock indicado (ENTRADA) y, si se pide, ingredientes."""

    def crear(precio: str = "1000.00", stock: int = 50, **extra: Any) -> dict[str, Any]:
        datos = {"nombre": f"Prod {uuid.uuid4().hex[:8]}", "precio_base": precio, "categoria_ids": [categoria["id"]], **extra}
        r = admin.post(f"{API}/productos", json=datos)
        assert r.status_code == 201, r.text
        producto = r.json()
        if stock:
            r = admin.post(f"{API}/productos/{producto['id']}/movimientos", json={"tipo": "ENTRADA", "cantidad": stock})
            assert r.status_code == 201, r.text
        return producto

    return crear


@pytest.fixture
def crear_ingrediente(admin: TestClient) -> Callable[..., int]:
    def crear(nombre: str | None = None, elaborado: bool = False, stock: float = 0, minimo: int = 0) -> int:
        datos = {"nombre": nombre or f"Ing {uuid.uuid4().hex[:8]}", "es_elaborado": elaborado, "stock_minimo": minimo}
        r = admin.post(f"{API}/ingredientes", json=datos)
        assert r.status_code == 201, r.text
        iid = r.json()["id"]
        if stock:
            assert admin.post(f"{API}/ingredientes/{iid}/movimientos", json={"tipo": "ENTRADA", "cantidad": stock}).status_code == 201
        return iid

    return crear

