"""Endpoints de configuración (/config). Horarios y estado: públicos. El resto: ADMIN."""

from typing import Annotated

from fastapi import APIRouter, Depends, status

from app.core.deps import require_roles
from app.core.schemas import ErrorResponse
from app.modules.config import service
from app.modules.config.deps import get_config_uow
from app.modules.config.schemas import (
    DiaBloqueadoCreate,
    DiaBloqueadoRead,
    EstadoLocal,
    Franja,
    LocalRead,
    LocalUpdate,
    ZonaCreate,
    ZonaRead,
    ZonaUpdate,
)
from app.modules.config.uow import ConfigUnitOfWork
from app.modules.usuarios.models import Usuario

router = APIRouter(prefix="/config", tags=["config"])

ConfigUoW = Annotated[ConfigUnitOfWork, Depends(get_config_uow)]
Admin = Annotated[Usuario, Depends(require_roles("ADMIN"))]
ERRORES = {
    401: {"model": ErrorResponse},
    403: {"model": ErrorResponse},
    404: {"model": ErrorResponse},
    422: {"model": ErrorResponse},
}


@router.get("/estado-local", response_model=EstadoLocal)
def estado_local(uow: ConfigUoW) -> EstadoLocal:
    """¿El local está abierto ahora? Si no, cuándo vuelve a abrir. Público."""
    return service.obtener_estado(uow)


@router.get("/local", response_model=LocalRead, responses=ERRORES)  # type: ignore
def obtener_local(_: Admin, uow: ConfigUoW) -> LocalRead:
    return service.obtener_local(uow)


@router.put("/local", response_model=LocalRead, responses=ERRORES)  # type: ignore
def actualizar_local(body: LocalUpdate, _: Admin, uow: ConfigUoW) -> LocalRead:
    return service.actualizar_local(uow, body)


@router.get("/horarios", response_model=list[Franja])
def listar_horarios(uow: ConfigUoW) -> list[Franja]:
    """Franjas operativas del local. Público: el menú muestra cuándo abre."""
    return service.listar_horarios(uow)


@router.put("/horarios", response_model=list[Franja], responses=ERRORES)  # type: ignore
def reemplazar_horarios(body: list[Franja], _: Admin, uow: ConfigUoW) -> list[Franja]:
    """Reemplaza TODAS las franjas por las que se envían."""
    return service.reemplazar_horarios(uow, body)


@router.get("/dias-bloqueados", response_model=list[DiaBloqueadoRead], responses=ERRORES)  # type: ignore
def listar_dias(_: Admin, uow: ConfigUoW) -> list[DiaBloqueadoRead]:
    """Cierres de hoy en adelante."""
    return service.listar_dias(uow)


@router.post(
    "/dias-bloqueados",
    status_code=status.HTTP_201_CREATED,
    response_model=DiaBloqueadoRead,
    responses=ERRORES,
)  # type: ignore
def bloquear_dia(body: DiaBloqueadoCreate, _: Admin, uow: ConfigUoW) -> DiaBloqueadoRead:
    return service.bloquear_dia(uow, body)


@router.delete("/dias-bloqueados/{dia_id}", status_code=status.HTTP_204_NO_CONTENT, responses=ERRORES)  # type: ignore
def desbloquear_dia(dia_id: int, _: Admin, uow: ConfigUoW) -> None:
    service.desbloquear_dia(uow, dia_id)


@router.get("/zonas", response_model=list[ZonaRead], responses=ERRORES)  # type: ignore
def listar_zonas(_: Admin, uow: ConfigUoW) -> list[ZonaRead]:
    return service.listar_zonas(uow)


@router.post("/zonas", status_code=status.HTTP_201_CREATED, response_model=ZonaRead, responses=ERRORES)  # type: ignore
def crear_zona(body: ZonaCreate, _: Admin, uow: ConfigUoW) -> ZonaRead:
    return service.crear_zona(uow, body)


@router.put("/zonas/{zona_id}", response_model=ZonaRead, responses=ERRORES)  # type: ignore
def actualizar_zona(zona_id: int, body: ZonaUpdate, _: Admin, uow: ConfigUoW) -> ZonaRead:
    """Edita la zona. Para darla de baja, mandá activo = false."""
    return service.actualizar_zona(uow, zona_id, body)
