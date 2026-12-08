# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

Aplicación web responsive: se usa tanto en celular como en escritorio.

## Users

Dos públicos con el mismo peso en las decisiones de diseño:

- **Cliente (`CLIENT`):** pide comida desde el celular o la computadora. Navega el catálogo, arma el carrito, elige una dirección dentro de la zona de cobertura, paga en efectivo o por transferencia y sigue sus pedidos.
- **Personal interno:** opera la tienda desde el panel.
  - `ADMIN` (Administrador): usuarios, categorías, productos, ingredientes, configuración y pedidos.
  - `STOCK` (Gestor de stock): ingredientes, productos e inventario.
  - `PEDIDOS` (Gestor de pedidos): gestión del ciclo de vida de los pedidos.

Además, el proyecto lo evalúa la cátedra (ver Product Purpose).

## Product Purpose

Food Store es el Trabajo Final Integrador individual de Programación 3 + Arquitectura y Diseño de Interfaces: una tienda de comidas con catálogo, carrito, pedidos, pagos e inventario.

El éxito se mide ante la cátedra en tres frentes:

1. **Cumplir la consigna:** todas las funcionalidades y reglas pedidas, con la arquitectura en capas requerida.
2. **Usabilidad:** flujos claros, estados vacíos y de error resueltos, y responsive real en celular y escritorio.
3. **Identidad visual:** un sistema de diseño propio y coherente (tokens y componentes reutilizables).

## Positioning

La tienda es ficticia y no tiene una marca ni un rubro reales, pero sí una ubicación: el local está en **Tunuyán, Mendoza** (Argentina). El origen de los envíos (Plaza Departamental) y la zona de cobertura (un polígono de unos 8 × 10 km alrededor del centro de Tunuyán) se cargan con el seed (`backend/app/db/seed.py`) y se editan desde la configuración (`/config`). Lo que distingue al proyecto es que resuelve la operación completa de punta a punta (cliente y personal interno en la misma aplicación, con permisos por rol) y no solo una vidriera.

## Operating Context

- El cliente compra en un flujo catálogo → carrito → dirección → pago → seguimiento del pedido.
- El personal trabaja desde un panel con menú lateral filtrado por rol.
- Las direcciones de entrega se validan contra la zona de cobertura de Tunuyán (polígono) con cálculo de distancia desde el local.
- Los pedidos avanzan por una máquina de estados (`backend/app/core/fsm.py`); registrar el pago confirma el pedido.
- El desarrollo avanza por fases (Fase 0: fundamentos y acceso; Fase 1–2: usuarios, direcciones, categorías, ingredientes, productos, catálogo; hechos: carrito en `/carrito` y checkout en `/checkout`; en curso: seguimiento de pedidos, pagos, inventario y configuración).

## Capabilities and Constraints

- **Stack existente:** FastAPI + SQLModel + PostgreSQL en el backend; React 19 + TypeScript + Vite + Tailwind 4 + TanStack Query + Zustand + React Router en el frontend.
- **Sesión:** JWT en cookies HttpOnly; el frontend nunca lee los tokens.
- **Confirmaciones y resultados:** modal de confirmación propio y páginas `/success` y `/error`. No se usan `window.confirm` ni avisos flotantes (toasts).
- **Pagos:** solo efectivo y transferencia (formas de pago habilitables desde la base). Sin pasarela de pago en línea.
- **Pagos idempotentes:** el registro de un pago usa una clave de idempotencia.
- **Idioma:** toda la interfaz y la terminología del dominio están en español rioplatense (pedido, carrito, cobertura, gestor de stock).
- **Disponible:** carrito (`/carrito`, pública, estado en `store/cartStore.ts`) y checkout (`/checkout`, solo para `CLIENT` con sesión: retiro en el local o envío a una dirección dentro de cobertura, cotización, forma de pago y notas; estado en `store/paymentStore.ts`).
- **Pendiente / sin decidir:** las pantallas de Mis pedidos, Pedidos, Inventario y Configuración todavía no están disponibles en el menú.

## Brand Commitments

- Nombre: **Food Store**.
- Ubicación: Tunuyán, Mendoza. Se puede usar como dato del negocio (dirección, zona de entrega), sin inventar a partir de ella más de lo que hay.
- No hay logo, rubro gastronómico ni personalidad de marca definidos; no inventarlos como hechos del negocio.

## Evidence on Hand

- ERD del modelo de datos: `docs/food_store_erd.svg`, `docs/food_store_erd.puml`.
- Usuario administrador de desarrollo creado por el seed (`backend/app/db/seed.py`).
- La consigna oficial no está en el repositorio; el código la referencia por secciones (por ejemplo, 9.4 para pagos).
- No existen testimonios, clientes, reseñas, métricas ni fotos reales. No fabricarlos; el contenido de ejemplo debe leerse como datos de demostración.

## Product Principles

1. **La consigna manda.** Ninguna decisión de diseño contradice una regla o funcionalidad pedida.
2. **Dos públicos, el mismo cuidado.** La tienda del cliente y el panel interno reciben el mismo nivel de terminación.
3. **Cada estado resuelto.** Cargando, vacío, error, sin permiso y fuera de cobertura tienen una respuesta clara, en celular y en escritorio.
4. **Un solo sistema.** Tokens y componentes compartidos; nada de estilos sueltos por pantalla.
5. **Acciones explícitas.** Lo importante se confirma en un modal propio y el resultado se informa en una página, nunca con avisos efímeros.
