"""Pagos en efectivo o transferencia (sección 9.4): registrar el pago confirma el pedido."""

from app.core.errors import ConflictError, NotFoundError, ValidationError
from app.modules.pagos.models import Pago
from app.modules.pagos.models import FormaPago
from app.modules.pagos.schemas import FormaPagoRead, PagoCreate, PagoRead
from app.modules.pedidos.service import es_staff, registrar_transicion
from app.modules.pedidos.uow import PedidosUnitOfWork
from app.modules.usuarios.models import Usuario

FORMAS_MANUALES = {"EFECTIVO", "TRANSFERENCIA"}


def _a_read(p: Pago) -> PagoRead:
    return PagoRead(
        id=p.id or 0,
        pedido_id=p.pedido_id,
        forma_pago_codigo=p.forma_pago_codigo,
        monto=p.monto,
        mp_status=p.mp_status,
        created_at=p.created_at,
    )


def formas_habilitadas(uow: PedidosUnitOfWork) -> list[FormaPagoRead]:
    with uow:
        formas = uow.formas_pago.list([FormaPago.habilitado.is_(True)], order_by=[FormaPago.codigo])  # type: ignore
        return [FormaPagoRead(codigo=f.codigo, nombre=f.nombre) for f in formas]


def registrar(uow: PedidosUnitOfWork, usuario: Usuario, pedido_id: int, datos: PagoCreate, clave: str) -> PagoRead:
    with uow:
        # Idempotencia: la misma clave devuelve el pago que ya se registró.
        previo = uow.pagos.por_clave(clave)
        if previo is not None:
            if previo.pedido_id != pedido_id:
                raise ConflictError("La Idempotency-Key ya fue usada", code="IDEMPOTENCY_KEY_EN_USO")
            return _a_read(previo)

        pedido = uow.pedidos.get_by_id(pedido_id)
        if pedido is None:
            raise NotFoundError("Pedido no encontrado", code="PEDIDO_NO_ENCONTRADO")
        if uow.pagos.de_pedido(pedido_id) is not None:
            raise ConflictError("Este pedido ya tiene un pago registrado", code="PAGO_YA_REGISTRADO")
        if pedido.estado_codigo != "PENDIENTE":
            raise ConflictError("Solo se puede pagar un pedido PENDIENTE", code="PEDIDO_NO_PENDIENTE")
        if pedido.forma_pago_codigo not in FORMAS_MANUALES:
            raise ValidationError("Este pedido no se paga de forma manual", code="FORMA_PAGO_NO_MANUAL")
        if datos.monto != pedido.total:
            raise ValidationError(
                f"El monto debe ser igual al total del pedido (${pedido.total})",
                field="monto",
                code="MONTO_INCORRECTO",
            )

        pago = uow.pagos.create(
            Pago(
                pedido_id=pedido_id,
                forma_pago_codigo=pedido.forma_pago_codigo,
                monto=datos.monto,
                mp_status="approved",
                external_reference=pedido.external_reference,
                idempotency_key=clave,
            )
        )
        # El pago confirma el pedido en la misma transacción.
        registrar_transicion(uow, pedido, "CONFIRMADO", usuario.id)
        return _a_read(pago)


def obtener(uow: PedidosUnitOfWork, usuario: Usuario, pedido_id: int) -> PagoRead:
    with uow:
        pedido = uow.pedidos.get_by_id(pedido_id)
        if pedido is None or (pedido.usuario_id != usuario.id and not es_staff(usuario)):
            raise NotFoundError("Pedido no encontrado", code="PEDIDO_NO_ENCONTRADO")
        pago = uow.pagos.de_pedido(pedido_id)
        if pago is None:
            raise NotFoundError("El pedido todavía no tiene pago", code="PAGO_NO_ENCONTRADO")
        return _a_read(pago)
