"""Baja lógica y reactivación (RN-16, sección 11.5): reactivar limpia deleted_at."""

import uuid
from collections.abc import Callable

from fastapi.testclient import TestClient

from app.main import app
from tests.helpers import API, PASSWORD


def test_reactivar_producto_queda_no_disponible(admin: TestClient, crear_producto: Callable[..., dict]) -> None:
    prod = crear_producto(stock=0)
    admin.delete(f"{API}/productos/{prod['id']}")
    r = admin.patch(f"{API}/productos/{prod['id']}/reactivar")
    assert r.status_code == 200
    assert r.json()["deleted_at"] is None
    assert r.json()["disponible"] is False  # se vuelve a habilitar a mano
    assert admin.patch(f"{API}/productos/{prod['id']}/reactivar").json()["code"] == "YA_ACTIVO"


def test_reactivar_ingrediente(admin: TestClient, crear_ingrediente: Callable[..., int]) -> None:
    i = crear_ingrediente()
    assert admin.delete(f"{API}/ingredientes/{i}").status_code == 204
    r = admin.patch(f"{API}/ingredientes/{i}/reactivar")
    assert r.status_code == 200 and r.json()["deleted_at"] is None


def test_reactivar_categoria_exige_padre_activo(admin: TestClient) -> None:
    padre = admin.post(f"{API}/categorias", json={"nombre": f"Padre {uuid.uuid4().hex[:6]}"}).json()
    hija = admin.post(f"{API}/categorias", json={"nombre": f"Hija {uuid.uuid4().hex[:6]}", "parent_id": padre["id"]}).json()
    assert admin.delete(f"{API}/categorias/{hija['id']}").status_code == 204
    assert admin.delete(f"{API}/categorias/{padre['id']}").status_code == 204
    r = admin.patch(f"{API}/categorias/{hija['id']}/reactivar")
    assert r.status_code == 409 and r.json()["code"] == "PADRE_INACTIVO"
    assert admin.patch(f"{API}/categorias/{padre['id']}/reactivar").status_code == 200
    assert admin.patch(f"{API}/categorias/{hija['id']}/reactivar").status_code == 200


def test_reactivar_usuario_vuelve_a_ingresar(admin: TestClient, cliente: TestClient) -> None:
    yo = cliente.get(f"{API}/auth/me").json()
    assert admin.delete(f"{API}/usuarios/{yo['id']}").status_code == 204
    login = {"username": cliente.email, "password": PASSWORD}  # type: ignore[attr-defined]
    assert TestClient(app).post(f"{API}/auth/token", data=login).status_code == 400
    assert admin.patch(f"{API}/usuarios/{yo['id']}/reactivar").status_code == 200
    assert TestClient(app).post(f"{API}/auth/token", data=login).status_code == 200


def test_solo_admin_reactiva(cliente: TestClient) -> None:
    assert cliente.patch(f"{API}/productos/1/reactivar").status_code == 403
