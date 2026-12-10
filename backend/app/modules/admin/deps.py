from app.modules.admin.uow import MetricasUnitOfWork


def get_metricas_uow() -> MetricasUnitOfWork:
    return MetricasUnitOfWork()
