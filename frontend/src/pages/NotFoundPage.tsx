import { Link } from "react-router";

/** Cualquier dirección que no existe. */
export default function NotFoundPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-surface-muted p-4">
      <div className="flex max-w-md flex-col items-center gap-3 text-center">
        <p className="text-5xl font-bold text-accent-700">404</p>
        <h1 className="text-xl font-bold text-navy-900">No encontramos esta página</h1>
        <p className="text-sm text-navy-500">Puede que la dirección esté mal escrita o que la página ya no exista.</p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <Link
            to="/catalogo"
            className="inline-flex h-10 items-center rounded-lg bg-accent-600 px-5 text-sm font-semibold text-white hover:bg-accent-700"
          >
            Ver el menú
          </Link>
          <Link
            to="/"
            className="inline-flex h-10 items-center rounded-lg border border-surface-border bg-surface px-5 text-sm font-medium text-navy-900 hover:bg-surface-muted"
          >
            Ir a mi panel
          </Link>
        </div>
      </div>
    </main>
  );
}
