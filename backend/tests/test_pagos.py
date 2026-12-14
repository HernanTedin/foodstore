"""Pagos (sección 9.4): registro idempotente y confirmación del pedido en la misma transacción."""

from collections.abc import Callable
from typing import Any

from fastapi.testclient import TestClient

from tests.helpers import API, clave, pedido


def _pedido(cliente: TestClient, crear_producto: Callable[..., dict], **extra: Any) -> dict:
    return cliente.post(f"{API}/pedidos", json=pedido(crear_producto(precio="3000.00")["id"], **extra), headers=clave()).json()


def test_formas_de_pago_habilitadas(cliente: TestClient) -> None:
    r = cliente.get(f"{API}/pagos/formas")
    assert [f["codigo"] for f in r.json()] == ["EFECTIVO", "TRANSFERENCIA"]  # MERCADOPAGO deshabilitada


def test_pago_confirma_el_pedido(admin: TestClient, cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    p = _pedido(cliente, crear_producto, forma_pago_codigo="TRANSFERENCIA")
    r = admin.post(f"{API}/pagos/{p['id']}", json={"monto": p["total"]}, headers=clave())
    assert r.status_code == 201
    assert r.json()["mp_status"] == "approved" and r.json()["forma_pago_codigo"] == "TRANSFERENCIA"
    detalle = cliente.get(f"{API}/pedidos/{p['id']}").json()
    assert detalle["estado"] == "CONFIRMADO"
    assert detalle["pago"]["monto"] == p["total"]
    assert [h["estado_hasta"] for h in detalle["historial"]] == ["PENDIENTE", "CONFIRMADO"]
    assert cliente.get(f"{API}/pagos/{p['id']}").json()["id"] == r.json()["id"]


def test_misma_clave_devuelve_el_mismo_pago(admin: TestClient, cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    p = _pedido(cliente, crear_producto)
    h = clave()
    a = admin.post(f"{API}/pagos/{p['id']}", json={"monto": p["total"]}, headers=h)
    b = admin.post(f"{API}/pagos/{p['id']}", json={"monto": p["total"]}, headers=h)
    assert a.status_code == b.status_code == 201 and a.json()["id"] == b.json()["id"]


def test_segundo_pago_409(admin: TestClient, cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    p = _pedido(cliente, crear_producto)
    admin.post(f"{API}/pagos/{p['id']}", json={"monto": p["total"]}, headers=clave())
    r = admin.post(f"{API}/pagos/{p['id']}", json={"monto": p["total"]}, headers=clave())
    assert r.status_code == 409 and r.json()["code"] == "PAGO_YA_REGISTRADO"


def test_monto_distinto_al_total_422(admin: TestClient, cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    p = _pedido(cliente, crear_producto)
    r = admin.post(f"{API}/pagos/{p['id']}", json={"monto": "1.00"}, headers=clave())
    assert r.status_code == 422 and r.json()["code"] == "MONTO_INCORRECTO"
    # Atomicidad: el pedido sigue pendiente.
    assert cliente.get(f"{API}/pedidos/{p['id']}").json()["estado"] == "PENDIENTE"


def test_pedido_cancelado_no_se_paga(admin: TestClient, cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    p = _pedido(cliente, crear_producto)
    cliente.post(f"{API}/pedidos/{p['id']}/cancelar", json={"motivo": "No lo quiero"})
    r = admin.post(f"{API}/pagos/{p['id']}", json={"monto": p["total"]}, headers=clave())
    assert r.status_code == 409 and r.json()["code"] == "PEDIDO_NO_PENDIENTE"


def test_pedido_inexistente_404(admin: TestClient) -> None:
    assert admin.post(f"{API}/pagos/999999", json={"monto": "10.00"}, headers=clave()).status_code == 404


def test_pago_sin_clave_422(admin: TestClient, cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    p = _pedido(cliente, crear_producto)
    assert admin.post(f"{API}/pagos/{p['id']}", json={"monto": p["total"]}).status_code == 422


def test_clave_usada_en_otro_pedido_409(admin: TestClient, cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    a, b = _pedido(cliente, crear_producto), _pedido(cliente, crear_producto)
    h = clave()
    admin.post(f"{API}/pagos/{a['id']}", json={"monto": a["total"]}, headers=h)
    r = admin.post(f"{API}/pagos/{b['id']}", json={"monto": b["total"]}, headers=h)
    assert r.status_code == 409 and r.json()["code"] == "IDEMPOTENCY_KEY_EN_USO"


def test_pago_ajeno_404_y_sin_pago_404(cliente: TestClient, nuevo_cliente: Callable[..., TestClient], crear_producto: Callable[..., dict]) -> None:
    p = _pedido(cliente, crear_producto)
    assert cliente.get(f"{API}/pagos/{p['id']}").status_code == 404  # todavía sin pago
    assert nuevo_cliente().get(f"{API}/pagos/{p['id']}").status_code == 404  # de otro cliente
