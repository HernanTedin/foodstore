import { useState, type ReactNode } from "react";

import { Header } from "@/shared/layout/Header";
import { Sidebar } from "@/shared/layout/Sidebar";

export function AppLayout({ children }: { children: ReactNode }) {
  const [menuAbierto, setMenuAbierto] = useState(false);

  return (
    <div className="flex min-h-dvh bg-surface-muted">
      <Sidebar menuAbierto={menuAbierto} onCerrar={() => setMenuAbierto(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header onAbrirMenu={() => setMenuAbierto(true)} />
        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
