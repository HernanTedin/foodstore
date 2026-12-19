import { createBrowserRouter } from "react-router";

import {
  MarcoCheckout,
  MarcoPanel,
  MarcoResultado,
  MarcoTienda,
  RutaConRol,
  RutaSesion,
} from "@/routes/guards";
import { Pagina } from "@/routes/Pagina";
import {
  CarritoPage,
  CatalogoPage,
  CategoriasPage,
  CheckoutPage,
  ConfiguracionPage,
  DireccionesPage,
  ErrorPage,
  GestionPedidosPage,
  IngredientesPage,
  InventarioPage,
  ItemInventarioPage,
  LoginPage,
  MisPedidosPage,
  NotFoundPage,
  PanelPage,
  PedidoDetallePage,
  PerfilPage,
  ProduccionPage,
  ProductosPage,
  RegisterPage,
  SuccessPage,
  UnauthorizedPage,
  UsuariosPage,
} from "@/routes/paginas";

export const router = createBrowserRouter([
  // Públicas: se pueden ver sin iniciar sesión.
  { path: "/login", element: <Pagina componente={LoginPage} /> },
  { path: "/register", element: <Pagina componente={RegisterPage} /> },
  // Tienda: pública, pero con sesión se ve dentro del panel (MarcoTienda decide).
  {
    element: <MarcoTienda />,
    children: [
      { path: "/catalogo", element: <Pagina componente={CatalogoPage} /> },
      { path: "/carrito", element: <Pagina componente={CarritoPage} /> },
    ],
  },

  // Protegidas: exigen sesión. Cada rama elige su marco.
  {
    element: <RutaSesion />,
    children: [
      // Compra: marco enfocado, sin menú lateral.
      {
        element: <MarcoCheckout />,
        children: [
          {
            element: <RutaConRol roles={["CLIENT"]} />,
            children: [{ path: "checkout", element: <Pagina componente={CheckoutPage} /> }],
          },
        ],
      },
      // Resultados: el marco depende de quién navegó (panel o compra).
      {
        element: <MarcoResultado />,
        children: [
          { path: "success", element: <Pagina componente={SuccessPage} /> },
          { path: "error", element: <Pagina componente={ErrorPage} /> },
        ],
      },
      // Panel: menú lateral y encabezado.
      {
        element: <MarcoPanel />,
        children: [
          { index: true, element: <Pagina componente={PanelPage} /> },
          { path: "unauthorized", element: <Pagina componente={UnauthorizedPage} /> },
          { path: "perfil", element: <Pagina componente={PerfilPage} /> },
          {
            element: <RutaConRol roles={["ADMIN"]} />,
            children: [
              { path: "usuarios", element: <Pagina componente={UsuariosPage} /> },
              { path: "categorias", element: <Pagina componente={CategoriasPage} /> },
              { path: "configuracion", element: <Pagina componente={ConfiguracionPage} /> },
            ],
          },
          {
            element: <RutaConRol roles={["ADMIN", "STOCK"]} />,
            children: [
              { path: "ingredientes", element: <Pagina componente={IngredientesPage} /> },
              { path: "productos", element: <Pagina componente={ProductosPage} /> },
              { path: "inventario", element: <Pagina componente={InventarioPage} /> },
              { path: "inventario/:tipo/:id", element: <Pagina componente={ItemInventarioPage} /> },
              { path: "produccion", element: <Pagina componente={ProduccionPage} /> },
            ],
          },
          {
            element: <RutaConRol roles={["CLIENT"]} />,
            children: [
              { path: "direcciones", element: <Pagina componente={DireccionesPage} /> },
              { path: "mis-pedidos", element: <Pagina componente={MisPedidosPage} /> },
              { path: "mis-pedidos/:id", element: <Pagina componente={PedidoDetallePage} /> },
            ],
          },
          {
            element: <RutaConRol roles={["ADMIN", "PEDIDOS"]} />,
            children: [
              { path: "pedidos", element: <Pagina componente={GestionPedidosPage} /> },
              { path: "pedidos/:id", element: <Pagina componente={PedidoDetallePage} /> },
            ],
          },
        ],
      },
    ],
  },

  // Cualquier otra dirección.
  { path: "*", element: <Pagina componente={NotFoundPage} /> },
]);
