import { createBrowserRouter } from "react-router";

import LoginPage from "@/features/auth/pages/LoginPage";
import RegisterPage from "@/features/auth/pages/RegisterPage";
import CatalogoPage from "@/features/catalogo/pages/CatalogoPage";
import CategoriasPage from "@/features/categorias/pages/CategoriasPage";
import DireccionesPage from "@/features/direcciones/pages/DireccionesPage";
import IngredientesPage from "@/features/ingredientes/pages/IngredientesPage";
import ProductosPage from "@/features/productos/pages/ProductosPage";
import UsuariosPage from "@/features/usuarios/pages/UsuariosPage";
import PanelPage from "@/pages/PanelPage";
import { ErrorPage, SuccessPage } from "@/pages/ResultPage";
import { RutaConRol, RutaProtegida } from "@/routes/guards";

export const router = createBrowserRouter([
  // Públicas: se pueden ver sin iniciar sesión.
  { path: "/login", element: <LoginPage /> },
  { path: "/register", element: <RegisterPage /> },
  { path: "/catalogo", element: <CatalogoPage /> },

  // Protegidas: exigen sesión y se muestran dentro del marco con menú lateral.
  {
    element: <RutaProtegida />,
    children: [
      { index: true, element: <PanelPage /> },
      { path: "success", element: <SuccessPage /> },
      { path: "error", element: <ErrorPage /> },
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
]);
