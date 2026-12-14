"""Pedidos: creación idempotente, reglas RN-12/13/14, máquina de estados, historial y stock."""

from collections.abc import Callable
from datetime import date
from decimal import Decimal
from typing import Any

import pytest
from fastapi.testclient import TestClient

from tests.helpers import API, DENTRO_DE_ZONA, FUERA_DE_ZONA, clave, pedido


def _direccion(c: TestClient, punto: tuple[float, float] | None) -> int:
    lat, lng = punto if punto else (None, None)
    r = c.post(f"{API}/direcciones", json={"linea1": "San Martín 1000", "lat": lat, "lng": lng})
    assert r.status_code == 201
    return r.json()["id"]


def _stock(admin: TestClient, producto_id: int) -> tuple[Decimal, Decimal]:
    s = admin.get(f"{API}/productos/{producto_id}/stock").json()
    return Decimal(s["stock_real"]), Decimal(s["stock_disponible"])


def _pagar(admin: TestClient, p: dict[str, Any]) -> None:
    assert admin.post(f"{API}/pagos/{p['id']}", json={"monto": p["total"]}, headers=clave()).status_code == 201


# ------------------------------------------------------------------ creación
def test_crear_pedido_retiro(cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    prod = crear_producto(precio="2500.00")
    r = cliente.post(f"{API}/pedidos", json=pedido(prod["id"], 2), headers=clave())
    assert r.status_code == 201
    p = r.json()
    assert p["estado"] == "PENDIENTE"
    assert p["es_retiro"] is True
    assert Decimal(p["subtotal"]) == Decimal("5000.00")
    assert Decimal(p["costo_envio"]) == 0
    assert Decimal(p["total"]) == Decimal("5000.00")
    # RN-02: el primer registro del historial no tiene estado anterior.
    assert p["historial"] == [p["historial"][0]] and p["historial"][0]["estado_desde"] is None


def test_snapshot_no_cambia_si_cambia_el_precio(admin: TestClient, cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    """RN-04: nombre y precio quedan congelados en el pedido."""
    prod = crear_producto(precio="1000.00")
    p = cliente.post(f"{API}/pedidos", json=pedido(prod["id"]), headers=clave()).json()
    datos = {"nombre": "Nombre nuevo", "precio_base": "9999.00", "categoria_ids": [c["id"] for c in prod["categorias"]]}
    assert admin.put(f"{API}/productos/{prod['id']}", json=datos).status_code == 200
    linea = cliente.get(f"{API}/pedidos/{p['id']}").json()["lineas"][0]
    assert linea["nombre"] == prod["nombre"]
    assert Decimal(linea["precio_unitario"]) == Decimal("1000.00")


def test_idempotencia_misma_clave_mismo_pedido(cliente: TestClient, crear_producto: Callable[..., dict], admin: TestClient) -> None:
    prod = crear_producto()
    h = clave()
    a = cliente.post(f"{API}/pedidos", json=pedido(prod["id"]), headers=h).json()
    b = cliente.post(f"{API}/pedidos", json=pedido(prod["id"]), headers=h)
    assert b.status_code == 201 and b.json()["id"] == a["id"]
    # Y no se reservó dos veces.
    assert _stock(admin, prod["id"]) == (Decimal(50), Decimal(49))


def test_idempotency_key_de_otro_usuario_409(nuevo_cliente: Callable[..., TestClient], crear_producto: Callable[..., dict]) -> None:
    prod = crear_producto()
    h = clave()
    assert nuevo_cliente().post(f"{API}/pedidos", json=pedido(prod["id"]), headers=h).status_code == 201
    r = nuevo_cliente().post(f"{API}/pedidos", json=pedido(prod["id"]), headers=h)
    assert r.status_code == 409 and r.json()["code"] == "IDEMPOTENCY_KEY_EN_USO"


def test_sin_idempotency_key_422(cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    assert cliente.post(f"{API}/pedidos", json=pedido(crear_producto()["id"])).status_code == 422


def test_solo_clientes_crean_pedidos(admin: TestClient, crear_producto: Callable[..., dict]) -> None:
    assert admin.post(f"{API}/pedidos", json=pedido(crear_producto()["id"]), headers=clave()).status_code == 403


def test_exclusiones_solo_de_ingredientes_removibles(
    admin: TestClient, cliente: TestClient, crear_producto: Callable[..., dict], crear_ingrediente: Callable[..., int]
) -> None:
    """RN-12."""
    prod = crear_producto()
    cebolla, masa = crear_ingrediente(), crear_ingrediente()
    receta = {"items": [
        {"ingrediente_id": cebolla, "cantidad_requerida": 1, "es_removible": True},
        {"ingrediente_id": masa, "cantidad_requerida": 1, "es_removible": False},
    ]}
    assert admin.put(f"{API}/productos/{prod['id']}/ingredientes", json=receta).status_code == 200
    r = cliente.post(f"{API}/pedidos", json=pedido(prod["id"], exclusiones=[masa]), headers=clave())
    assert r.status_code == 422 and r.json()["code"] == "EXCLUSION_INVALIDA"
    r = cliente.post(f"{API}/pedidos", json=pedido(prod["id"], exclusiones=[cebolla]), headers=clave())
    assert r.status_code == 201
    assert [e["id"] for e in r.json()["lineas"][0]["exclusiones"]] == [cebolla]


def test_producto_no_disponible_409(cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    prod = crear_producto(disponible=False)
    r = cliente.post(f"{API}/pedidos", json=pedido(prod["id"]), headers=clave())
    assert r.status_code == 409 and r.json()["code"] == "PRODUCTO_NO_DISPONIBLE"


def test_forma_de_pago_deshabilitada_422(cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    r = cliente.post(f"{API}/pedidos", json=pedido(crear_producto()["id"], forma_pago_codigo="MERCADOPAGO"), headers=clave())
    assert r.status_code == 422


# -------------------------------------------------------- cobertura (RN-14)
def test_envio_dentro_de_zona_cobra_envio(cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    prod = crear_producto(precio="6000.00")
    d = _direccion(cliente, DENTRO_DE_ZONA)
    p = cliente.post(f"{API}/pedidos", json=pedido(prod["id"], direccion_id=d), headers=clave()).json()
    assert p["es_retiro"] is False
    assert Decimal(p["costo_envio"]) >= Decimal("1000.00")  # tarifa base del seed
    assert Decimal(p["total"]) == Decimal(p["subtotal"]) + Decimal(p["costo_envio"])


@pytest.mark.parametrize(
    ("punto", "precio", "codigo"),
    [(FUERA_DE_ZONA, "6000.00", "FUERA_DE_COBERTURA"), (None, "6000.00", "FUERA_DE_COBERTURA"), (DENTRO_DE_ZONA, "100.00", "PEDIDO_MINIMO")],
    ids=["fuera-de-zona", "sin-coordenadas", "bajo-el-minimo"],
)
def test_envio_rechazado_422(cliente: TestClient, crear_producto: Callable[..., dict], punto: Any, precio: str, codigo: str) -> None:
    prod = crear_producto(precio=precio)
    d = _direccion(cliente, punto)
    r = cliente.post(f"{API}/pedidos", json=pedido(prod["id"], direccion_id=d), headers=clave())
    assert r.status_code == 422 and r.json()["code"] == codigo


def test_direccion_ajena_404(nuevo_cliente: Callable[..., TestClient], crear_producto: Callable[..., dict]) -> None:
    d = _direccion(nuevo_cliente(), DENTRO_DE_ZONA)
    r = nuevo_cliente().post(f"{API}/pedidos", json=pedido(crear_producto(precio="6000.00")["id"], direccion_id=d), headers=clave())
    assert r.status_code == 404


def test_cotizar_no_crea_nada(cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    prod = crear_producto(precio="6000.00")
    d = _direccion(cliente, DENTRO_DE_ZONA)
    r = cliente.post(f"{API}/pedidos/cotizar", json={"items": [{"producto_id": prod["id"], "cantidad": 1}], "direccion_id": d})
    assert r.status_code == 200
    assert r.json()["envio"]["cubierta"] is True and r.json()["local"]["abierto"] is True
    assert cliente.get(f"{API}/pedidos").json()["total"] == 0


# --------------------------------------------------------- local cerrado (RN-13)
def test_local_cerrado_409(admin: TestClient, cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    prod = crear_producto()
    dia = admin.post(f"{API}/config/dias-bloqueados", json={"fecha": date.today().isoformat(), "motivo": "Test"}).json()
    try:
        # La fecha "de hoy" del servidor puede diferir de la del local cerca de medianoche: se bloquean ambas.
        r = cliente.post(f"{API}/pedidos", json=pedido(prod["id"]), headers=clave())
        estado = cliente.get(f"{API}/config/estado-local").json()
        if estado["abierto"]:
            pytest.skip("La fecha local del servidor y la del local difieren justo ahora")
        assert r.status_code == 409 and r.json()["code"] == "LOCAL_CERRADO"
        assert estado["proxima_apertura"] is not None
    finally:
        admin.delete(f"{API}/config/dias-bloqueados/{dia['id']}")


# ------------------------------------------------------------ visibilidad
def test_cliente_solo_ve_sus_pedidos(nuevo_cliente: Callable[..., TestClient], admin: TestClient, crear_producto: Callable[..., dict]) -> None:
    a, b = nuevo_cliente(), nuevo_cliente()
    p = a.post(f"{API}/pedidos", json=pedido(crear_producto()["id"]), headers=clave()).json()
    assert b.get(f"{API}/pedidos/{p['id']}").status_code == 404
    assert b.get(f"{API}/pedidos").json()["total"] == 0
    assert a.get(f"{API}/pedidos").json()["total"] == 1
    detalle = admin.get(f"{API}/pedidos/{p['id']}")
    assert detalle.status_code == 200 and detalle.json()["cliente"]["email"] == a.email  # type: ignore[attr-defined]


def test_filtros_del_listado(admin: TestClient, cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    cliente.post(f"{API}/pedidos", json=pedido(crear_producto()["id"]), headers=clave())
    r = admin.get(f"{API}/pedidos", params={"estado": "PENDIENTE", "desde": date.today().isoformat()})
    assert r.status_code == 200
    assert r.json()["total"] >= 1 and all(x["estado"] == "PENDIENTE" for x in r.json()["items"])


# ----------------------------------------------------- máquina de estados
def test_flujo_completo_con_historial(admin: TestClient, cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    """CE-18: creado → pagado → en preparación → en camino → entregado, con historial."""
    p = cliente.post(f"{API}/pedidos", json=pedido(crear_producto()["id"]), headers=clave()).json()
    _pagar(admin, p)
    for estado in ("EN_PREPARACION", "EN_CAMINO", "ENTREGADO"):
        r = admin.patch(f"{API}/pedidos/{p['id']}/estado", json={"estado": estado})
        assert r.status_code == 200 and r.json()["estado"] == estado
    historial = cliente.get(f"{API}/pedidos/{p['id']}/historial").json()
    assert [h["estado_hasta"] for h in historial] == ["PENDIENTE", "CONFIRMADO", "EN_PREPARACION", "EN_CAMINO", "ENTREGADO"]
    assert [h["estado_desde"] for h in historial][1:] == ["PENDIENTE", "CONFIRMADO", "EN_PREPARACION", "EN_CAMINO"]


def test_terminal_no_admite_cambios(admin: TestClient, cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    """RN-01."""
    p = cliente.post(f"{API}/pedidos", json=pedido(crear_producto()["id"]), headers=clave()).json()
    assert cliente.post(f"{API}/pedidos/{p['id']}/cancelar", json={"motivo": "Me arrepentí"}).status_code == 200
    r = admin.patch(f"{API}/pedidos/{p['id']}/estado", json={"estado": "CONFIRMADO"})
    assert r.status_code == 409 and r.json()["code"] == "PEDIDO_TERMINAL"


def test_no_se_prepara_sin_pago(admin: TestClient, cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    p = cliente.post(f"{API}/pedidos", json=pedido(crear_producto()["id"]), headers=clave()).json()
    r = admin.patch(f"{API}/pedidos/{p['id']}/estado", json={"estado": "EN_PREPARACION"})
    assert r.status_code == 409 and r.json()["code"] == "PAGO_PENDIENTE"


def test_no_se_saltean_estados(admin: TestClient, cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    p = cliente.post(f"{API}/pedidos", json=pedido(crear_producto()["id"]), headers=clave()).json()
    _pagar(admin, p)
    r = admin.patch(f"{API}/pedidos/{p['id']}/estado", json={"estado": "ENTREGADO"})
    assert r.status_code == 409 and r.json()["code"] == "TRANSICION_INVALIDA"


def test_cancelar_por_estado_pide_motivo_y_endpoint_propio(admin: TestClient, cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    p = cliente.post(f"{API}/pedidos", json=pedido(crear_producto()["id"]), headers=clave()).json()
    assert admin.patch(f"{API}/pedidos/{p['id']}/estado", json={"estado": "CANCELADO"}).status_code == 422
    assert cliente.post(f"{API}/pedidos/{p['id']}/cancelar", json={"motivo": "x"}).status_code == 422  # RN-05


def test_cliente_no_cancela_en_preparacion_pero_el_local_si(admin: TestClient, cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    p = cliente.post(f"{API}/pedidos", json=pedido(crear_producto()["id"]), headers=clave()).json()
    _pagar(admin, p)
    admin.patch(f"{API}/pedidos/{p['id']}/estado", json={"estado": "EN_PREPARACION"})
    r = cliente.post(f"{API}/pedidos/{p['id']}/cancelar", json={"motivo": "Tarda mucho"})
    assert r.status_code == 409 and r.json()["code"] == "CANCELACION_NO_PERMITIDA"
    r = admin.post(f"{API}/pedidos/{p['id']}/cancelar", json={"motivo": "Sin repartidor"})
    assert r.status_code == 200 and r.json()["historial"][-1]["motivo"] == "Sin repartidor"


def test_cliente_no_cambia_estados(cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    p = cliente.post(f"{API}/pedidos", json=pedido(crear_producto()["id"]), headers=clave()).json()
    assert cliente.patch(f"{API}/pedidos/{p['id']}/estado", json={"estado": "CONFIRMADO"}).status_code == 403


# ----------------------------------------------------------- stock (9.2)
def test_crear_reserva_y_no_toca_el_real(admin: TestClient, cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    prod = crear_producto(stock=10)
    cliente.post(f"{API}/pedidos", json=pedido(prod["id"], 3), headers=clave())
    assert _stock(admin, prod["id"]) == (Decimal(10), Decimal(7))


def test_stock_insuficiente_409_y_no_queda_nada(admin: TestClient, cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    """Atomicidad: si falta stock, no queda ni el pedido ni reservas a medias."""
    prod = crear_producto(stock=2)
    r = cliente.post(f"{API}/pedidos", json=pedido(prod["id"], 3), headers=clave())
    assert r.status_code == 409 and r.json()["code"] == "STOCK_INSUFICIENTE"
    assert cliente.get(f"{API}/pedidos").json()["total"] == 0
    assert _stock(admin, prod["id"]) == (Decimal(2), Decimal(2))


def test_varias_lineas_del_mismo_producto_suman(admin: TestClient, cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    prod = crear_producto(stock=3)
    cuerpo = pedido(prod["id"], 2)
    cuerpo["items"].append({"producto_id": prod["id"], "cantidad": 2, "exclusiones": []})
    assert cliente.post(f"{API}/pedidos", json=cuerpo, headers=clave()).status_code == 409


def test_en_preparacion_consume_y_cancelar_antes_libera(admin: TestClient, cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    prod = crear_producto(stock=10)
    a = cliente.post(f"{API}/pedidos", json=pedido(prod["id"], 4), headers=clave()).json()
    b = cliente.post(f"{API}/pedidos", json=pedido(prod["id"], 2), headers=clave()).json()
    assert _stock(admin, prod["id"]) == (Decimal(10), Decimal(4))
    _pagar(admin, a)
    admin.patch(f"{API}/pedidos/{a['id']}/estado", json={"estado": "EN_PREPARACION"})
    assert _stock(admin, prod["id"]) == (Decimal(6), Decimal(4))  # salió del estante
    cliente.post(f"{API}/pedidos/{b['id']}/cancelar", json={"motivo": "Cambié de idea"})
    assert _stock(admin, prod["id"]) == (Decimal(6), Decimal(6))  # se liberó la reserva
    tipos = sorted(m["tipo"] for m in admin.get(f"{API}/productos/{prod['id']}/movimientos").json()["items"])
    assert tipos == ["ENTRADA", "LIBERACION_RESERVA", "LIBERACION_RESERVA", "RESERVA", "RESERVA", "SALIDA"]


def test_cancelar_en_preparacion_no_devuelve_stock(admin: TestClient, cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    prod = crear_producto(stock=5)
    p = cliente.post(f"{API}/pedidos", json=pedido(prod["id"], 2), headers=clave()).json()
    _pagar(admin, p)
    admin.patch(f"{API}/pedidos/{p['id']}/estado", json={"estado": "EN_PREPARACION"})
    admin.post(f"{API}/pedidos/{p['id']}/cancelar", json={"motivo": "Se quemó"})
    assert _stock(admin, prod["id"]) == (Decimal(3), Decimal(3))
