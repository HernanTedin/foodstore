import { createBrowserRouter } from "react-router";

import LoginPage from "@/features/auth/pages/LoginPage";
import RegisterPage from "@/features/auth/pages/RegisterPage";
import CarritoPage from "@/features/carrito/pages/CarritoPage";
import CatalogoPage from "@/features/catalogo/pages/CatalogoPage";
import CategoriasPage from "@/features/categorias/pages/CategoriasPage";
import DireccionesPage from "@/features/direcciones/pages/DireccionesPage";
import IngredientesPage from "@/features/ingredientes/pages/IngredientesPage";
import CheckoutPage from "@/features/pedidos/pages/CheckoutPage";
import ProductosPage from "@/features/productos/pages/ProductosPage";
import UsuariosPage from "@/features/usuarios/pages/UsuariosPage";
import PanelPage from "@/pages/PanelPage";
import { ErrorPage, SuccessPage } from "@/pages/ResultPage";
import {
  MarcoCheckout,
  MarcoPanel,
  MarcoResultado,
  RutaConRol,
  RutaSesion,
} from "@/routes/guards";

export const router = createBrowserRouter([
  // Públicas: se pueden ver sin iniciar sesión.
  { path: "/login", element: <LoginPage /> },
  { path: "/register", element: <RegisterPage /> },
  { path: "/catalogo", element: <CatalogoPage /> },
  { path: "/carrito", element: <CarritoPage /> },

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
            children: [{ path: "checkout", element: <CheckoutPage /> }],
          },
        ],
      },
      // Resultados: el marco depende de quién navegó (panel o compra).
      {
        element: <MarcoResultado />,
        children: [
          { path: "success", element: <SuccessPage /> },
          { path: "error", element: <ErrorPage /> },
        ],
      },
      // Panel: menú lateral y encabezado.
      {
        element: <MarcoPanel />,
        children: [
          { index: true, element: <PanelPage /> },
          {
            element: <RutaConRol roles={["ADMIN"]} />,
            children: [
              { path: "usuarios", element: <UsuariosPage /> },
              { path: "categorias", element: <CategoriasPage /> },
            ],
          },
          {
            element: <RutaConRol roles={["ADMIN", "STOCK"]} />,
            children: [
              { path: "ingredientes", element: <IngredientesPage /> },
              { path: "productos", element: <ProductosPage /> },
            ],
          },
          {
            element: <RutaConRol roles={["CLIENT"]} />,
            children: [{ path: "direcciones", element: <DireccionesPage /> }],
          },
        ],
      },
    ],
  },
]);
