import type { RolCodigo } from "@/shared/types/api";

export interface NavItem {
  label: string;
  to: string;
  roles: RolCodigo[];
  disponible: boolean;
}

export const ROL_NOMBRE: Record<RolCodigo, string> = {
  ADMIN: "Administrador",
  STOCK: "Gestor de stock",
  PEDIDOS: "Gestor de pedidos",
  CLIENT: "Cliente",
};

/** Menú lateral. Cada ítem se muestra solo a los roles indicados. */
export const NAV: NavItem[] = [
  {
    label: "Inicio",
    to: "/",
    roles: ["ADMIN", "STOCK", "PEDIDOS", "CLIENT"],
    disponible: true,
  },
  { label: "Catálogo", to: "/catalogo", roles: ["CLIENT"], disponible: true },
  { label: "Carrito", to: "/carrito", roles: ["CLIENT"], disponible: true },
  {
    label: "Mis pedidos",
    to: "/mis-pedidos",
    roles: ["CLIENT"],
    disponible: true,
  },
  {
    label: "Pedidos",
    to: "/pedidos",
    roles: ["ADMIN", "PEDIDOS"],
    disponible: true,
  },
  {
    label: "Inventario",
    to: "/inventario",
    roles: ["ADMIN", "STOCK"],
    disponible: true,
  },
  {
    label: "Producción",
    to: "/produccion",
    roles: ["ADMIN", "STOCK"],
    disponible: true,
  },

  {
    label: "Direcciones",
    to: "/direcciones",
    roles: ["CLIENT"],
    disponible: true,
  },
  {
    label: "Ingredientes",
    to: "/ingredientes",
    roles: ["ADMIN", "STOCK"],
    disponible: true,
  },
  {
    label: "Categorías",
    to: "/categorias",
    roles: ["ADMIN"],
    disponible: true,
  },
  {
    label: "Productos",
    to: "/productos",
    roles: ["ADMIN", "STOCK"],
    disponible: true,
  },
  { label: "Usuarios", to: "/usuarios", roles: ["ADMIN"], disponible: true },
  {
    label: "Configuración",
    to: "/configuracion",
    roles: ["ADMIN"],
    disponible: true,
  },
  {
    label: "Mi perfil",
    to: "/perfil",
    roles: ["ADMIN", "STOCK", "PEDIDOS", "CLIENT"],
    disponible: true,
  },
];
