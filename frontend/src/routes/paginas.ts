/**
 * Páginas con carga diferida (lazy): cada una se descarga recién cuando se visita.
 * La primera carga es más liviana y, por ejemplo, recharts solo baja al abrir el panel.
 */
import { lazy } from "react";

export const LoginPage = lazy(() => import("@/features/auth/pages/LoginPage"));
export const RegisterPage = lazy(() => import("@/features/auth/pages/RegisterPage"));
export const CarritoPage = lazy(() => import("@/features/carrito/pages/CarritoPage"));
export const CatalogoPage = lazy(() => import("@/features/catalogo/pages/CatalogoPage"));
export const CategoriasPage = lazy(() => import("@/features/categorias/pages/CategoriasPage"));
export const ConfiguracionPage = lazy(() => import("@/features/configuracion/pages/ConfiguracionPage"));
export const DireccionesPage = lazy(() => import("@/features/direcciones/pages/DireccionesPage"));
export const IngredientesPage = lazy(() => import("@/features/ingredientes/pages/IngredientesPage"));
export const InventarioPage = lazy(() => import("@/features/inventario/pages/InventarioPage"));
export const ItemInventarioPage = lazy(() => import("@/features/inventario/pages/ItemInventarioPage"));
export const CheckoutPage = lazy(() => import("@/features/pedidos/pages/CheckoutPage"));
export const GestionPedidosPage = lazy(() => import("@/features/pedidos/pages/GestionPedidosPage"));
export const MisPedidosPage = lazy(() => import("@/features/pedidos/pages/MisPedidosPage"));
export const PedidoDetallePage = lazy(() => import("@/features/pedidos/pages/PedidoDetallePage"));
export const ProduccionPage = lazy(() => import("@/features/produccion/pages/ProduccionPage"));
export const ProductosPage = lazy(() => import("@/features/productos/pages/ProductosPage"));
export const UsuariosPage = lazy(() => import("@/features/usuarios/pages/UsuariosPage"));
export const PerfilPage = lazy(() => import("@/features/auth/pages/PerfilPage"));
export const PanelPage = lazy(() => import("@/pages/PanelPage"));
export const NotFoundPage = lazy(() => import("@/pages/NotFoundPage"));
export const UnauthorizedPage = lazy(() => import("@/pages/UnauthorizedPage"));
export const SuccessPage = lazy(() => import("@/pages/ResultPage").then((m) => ({ default: m.SuccessPage })));
export const ErrorPage = lazy(() => import("@/pages/ResultPage").then((m) => ({ default: m.ErrorPage })));
