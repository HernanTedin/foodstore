"""Inventario y producción (sección 8): doble ledger, stock derivado, lotes con FEFO y órdenes."""

from collections.abc import Callable
from datetime import date, timedelta
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient

from tests.helpers import API, clave, pedido


def _si(admin: TestClient, iid: int) -> tuple[Decimal, Decimal]:
    s = admin.get(f"{API}/ingredientes/{iid}/stock").json()
    return Decimal(s["stock_real"]), Decimal(s["stock_disponible"])


def _mov(admin: TestClient, ruta: str, tipo: str, cantidad: float, **extra: object):  # noqa: ANN202
    return admin.post(f"{API}/{ruta}/movimientos", json={"tipo": tipo, "cantidad": cantidad, **extra})


def test_ejemplo_8_4_diez_pizzas(admin: TestClient, crear_producto: Callable[..., dict], crear_ingrediente: Callable[..., int]) -> None:
    """El ejemplo de la consigna, número por número."""
    harina, queso, caja = crear_ingrediente(stock=10), crear_ingrediente(stock=5), crear_ingrediente(stock=50)
    pizza = crear_producto(stock=0)["id"]
    receta = {"items": [
        {"ingrediente_id": harina, "cantidad_requerida": 0.3, "unidad_medida": "KG"},
        {"ingrediente_id": queso, "cantidad_requerida": 0.25, "unidad_medida": "KG"},
        {"ingrediente_id": caja, "cantidad_requerida": 1, "unidad_medida": "UN"},
    ]}
    assert admin.put(f"{API}/productos/{pizza}/ingredientes", json=receta).status_code == 200

    orden = admin.post(f"{API}/produccion", json={"producto_id": pizza, "cantidad_a_producir": 10}).json()
    assert orden["estado"] == "PLANIFICADA"
    assert [_si(admin, i) for i in (harina, queso, caja)] == [(10, 7), (5, Decimal("2.5")), (50, 40)]

    assert admin.patch(f"{API}/produccion/{orden['id']}/completar").status_code == 409  # sin iniciar
    assert admin.patch(f"{API}/produccion/{orden['id']}/iniciar").json()["estado"] == "EN_PROCESO"
    assert admin.patch(f"{API}/produccion/{orden['id']}/completar", json={}).json()["estado"] == "COMPLETADA"

    assert [_si(admin, i) for i in (harina, queso, caja)] == [(7, 7), (Decimal("2.5"), Decimal("2.5")), (40, 40)]
    assert Decimal(admin.get(f"{API}/productos/{pizza}/stock").json()["stock_real"]) == 10
    # 7 movimientos: 3 liberaciones + 3 salidas de insumos y 1 entrada del producto (más las reservas).
    tipos = sorted(m["tipo"] for m in admin.get(f"{API}/ingredientes/{harina}/movimientos").json()["items"])
    assert tipos == ["ENTRADA", "LIBERACION_RESERVA", "RESERVA", "SALIDA"]


def test_orden_sin_insumos_suficientes_409(admin: TestClient, crear_producto: Callable[..., dict], crear_ingrediente: Callable[..., int]) -> None:
    harina = crear_ingrediente(stock=1)
    prod = crear_producto(stock=0)["id"]
    admin.put(f"{API}/productos/{prod}/ingredientes", json={"items": [{"ingrediente_id": harina, "cantidad_requerida": 1}]})
    r = admin.post(f"{API}/produccion", json={"producto_id": prod, "cantidad_a_producir": 5})
    assert r.status_code == 409 and "Faltan insumos" in r.json()["detail"]


def test_orden_xor_producto_o_ingrediente_422(admin: TestClient, crear_ingrediente: Callable[..., int]) -> None:
    i = crear_ingrediente()
    assert admin.post(f"{API}/produccion", json={"producto_id": 1, "ingrediente_id": i, "cantidad_a_producir": 1}).status_code == 422
    assert admin.post(f"{API}/produccion", json={"cantidad_a_producir": 1}).status_code == 422


def test_cancelar_orden_libera_insumos(admin: TestClient, crear_producto: Callable[..., dict], crear_ingrediente: Callable[..., int]) -> None:
    caja = crear_ingrediente(stock=10)
    prod = crear_producto(stock=0)["id"]
    admin.put(f"{API}/productos/{prod}/ingredientes", json={"items": [{"ingrediente_id": caja, "cantidad_requerida": 1}]})
    orden = admin.post(f"{API}/produccion", json={"producto_id": prod, "cantidad_a_producir": 4}).json()
    assert _si(admin, caja) == (10, 6)
    r = admin.patch(f"{API}/produccion/{orden['id']}/cancelar", json={"motivo": "Se cortó la luz"})
    assert r.json()["estado"] == "CANCELADA" and r.json()["motivo_cancelacion"] == "Se cortó la luz"
    assert _si(admin, caja) == (10, 10)
    assert admin.patch(f"{API}/produccion/{orden['id']}/iniciar").status_code == 409


def test_producir_lote_con_vencimiento(admin: TestClient, crear_producto: Callable[..., dict], crear_ingrediente: Callable[..., int]) -> None:
    caja = crear_ingrediente(stock=5)
    prod = crear_producto(stock=0)["id"]
    admin.put(f"{API}/productos/{prod}/ingredientes", json={"items": [{"ingrediente_id": caja, "cantidad_requerida": 1}]})
    orden = admin.post(f"{API}/produccion", json={"producto_id": prod, "cantidad_a_producir": 3}).json()
    admin.patch(f"{API}/produccion/{orden['id']}/iniciar")
    vence = (date.today() + timedelta(days=5)).isoformat()
    admin.patch(f"{API}/produccion/{orden['id']}/completar", json={"codigo_lote": "P-1", "fecha_vencimiento": vence})
    lotes = admin.get(f"{API}/productos/{prod}/lotes").json()
    assert [(x["codigo_lote"], Decimal(x["stock_real"])) for x in lotes] == [("P-1", 3)]


def test_ingrediente_elaborado_y_ciclos(admin: TestClient, crear_ingrediente: Callable[..., int]) -> None:
    """RN-11: solo los elaborados tienen receta y no puede haber ciclos."""
    salsa, base, tomate = crear_ingrediente(elaborado=True), crear_ingrediente(elaborado=True), crear_ingrediente(stock=10)
    receta = lambda comp, cant=1: {"items": [{"componente_id": comp, "cantidad_requerida": cant}]}  # noqa: E731
    assert admin.put(f"{API}/ingredientes/{salsa}/receta", json=receta(tomate, 2)).status_code == 200
    assert admin.put(f"{API}/ingredientes/{tomate}/receta", json=receta(salsa)).status_code == 422
    assert admin.put(f"{API}/ingredientes/{base}/receta", json=receta(salsa)).status_code == 200
    r = admin.put(f"{API}/ingredientes/{salsa}/receta", json=receta(base))
    assert r.status_code == 422 and r.json()["code"] == "CICLO_EN_RECETA"

    orden = admin.post(f"{API}/produccion", json={"ingrediente_id": salsa, "cantidad_a_producir": 3}).json()
    admin.patch(f"{API}/produccion/{orden['id']}/iniciar")
    admin.patch(f"{API}/produccion/{orden['id']}/completar")
    assert _si(admin, salsa) == (3, 3) and _si(admin, tomate) == (4, 4)
    assert admin.post(f"{API}/produccion", json={"ingrediente_id": tomate, "cantidad_a_producir": 1}).status_code == 422


@pytest.mark.parametrize(
    ("tipo", "extra", "esperado"),
    [
        ("MERMA", {}, 422),  # RN-08: sin motivo
        ("MERMA", {"motivo": "ROTURA"}, 201),
        ("MERMA", {"motivo": "porque sí"}, 422),
        ("SALIDA", {}, 422),  # RN-07: no es manual
        ("RESERVA", {}, 422),
        ("AJUSTE_POSITIVO", {}, 201),
        ("ENTRADA", {"codigo_lote": "X", "fecha_vencimiento": "2030-01-01"}, 422),  # los insumos no tienen lotes
    ],
)
def test_movimientos_manuales_de_insumos(admin: TestClient, crear_ingrediente: Callable[..., int], tipo: str, extra: dict, esperado: int) -> None:
    i = crear_ingrediente(stock=10)
    assert _mov(admin, f"ingredientes/{i}", tipo, 1, **extra).status_code == esperado


def test_no_se_resta_mas_de_lo_disponible(admin: TestClient, crear_ingrediente: Callable[..., int]) -> None:
    i = crear_ingrediente(stock=3)
    assert _mov(admin, f"ingredientes/{i}", "AJUSTE_NEGATIVO", 5).status_code == 409


def test_fefo_y_lotes_vencidos(admin: TestClient, cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    """RN-09: se reserva primero el lote que vence antes; los vencidos no se venden."""
    prod = crear_producto(stock=0)["id"]
    hoy = date.today()
    for codigo, cant, dias in (("L-B", 5, 10), ("L-A", 3, 3), ("L-V", 4, -1)):
        r = _mov(admin, f"productos/{prod}", "ENTRADA", cant, codigo_lote=codigo, fecha_vencimiento=(hoy + timedelta(days=dias)).isoformat())
        assert r.status_code == 201
    assert _mov(admin, f"productos/{prod}", "ENTRADA", 1, codigo_lote="l-a", fecha_vencimiento="2030-01-01").status_code == 409
    assert _mov(admin, f"productos/{prod}", "ENTRADA", 1, codigo_lote="L-Z").status_code == 422

    assert cliente.post(f"{API}/pedidos", json=pedido(prod, 4), headers=clave()).status_code == 201
    lotes = {x["codigo_lote"]: x for x in admin.get(f"{API}/productos/{prod}/lotes").json()}
    assert [Decimal(lotes[c]["stock_disponible"]) for c in ("L-A", "L-B", "L-V")] == [0, 4, 4]
    assert lotes["L-V"]["vencido"] is True
    # Quedan 4 vigentes en L-B: pedir 5 falla aunque el vencido tenga 4.
    r = cliente.post(f"{API}/pedidos", json=pedido(prod, 5), headers=clave())
    assert r.status_code == 409 and r.json()["code"] == "STOCK_INSUFICIENTE"

    por_vencer = [x["codigo_lote"] for x in admin.get(f"{API}/inventario/por-vencer", params={"dias": 7}).json() if x["producto_id"] == prod]
    assert sorted(por_vencer) == ["L-A", "L-V"]
    # El vencido se da de baja con una merma por VENCIMIENTO sobre ese lote.
    assert _mov(admin, f"productos/{prod}", "MERMA", 4, motivo="VENCIMIENTO", lote_id=lotes["L-V"]["id"]).status_code == 201
    lotes = {x["codigo_lote"]: x for x in admin.get(f"{API}/productos/{prod}/lotes").json()}
    assert Decimal(lotes["L-V"]["stock_real"]) == 0


def test_inventario_y_stock_en_catalogo(admin: TestClient, crear_producto: Callable[..., dict]) -> None:
    prod = crear_producto(stock=2, stock_minimo=5)
    fila = next(x for x in admin.get(f"{API}/inventario/productos").json() if x["id"] == prod["id"])
    assert fila["bajo_minimo"] is True and Decimal(fila["stock_real"]) == 2
    assert all(x["bajo_minimo"] for x in admin.get(f"{API}/inventario/productos", params={"solo_bajo_minimo": True}).json())
    # El catálogo público muestra el disponible.
    publico = TestClient(admin.app).get(f"{API}/productos/{prod['id']}").json()
    assert Decimal(publico["stock_disponible"]) == 2


def test_cliente_no_accede_a_inventario(cliente: TestClient) -> None:
    for ruta in ("/inventario/productos", "/produccion", "/inventario/por-vencer"):
        assert cliente.get(f"{API}{ruta}").status_code == 403
