import { Link } from "react-router";

/** Con sesión pero sin el rol necesario (403). La sesión no se cierra. */
export default function UnauthorizedPage() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
      <p className="text-5xl font-bold text-accent-700">403</p>
      <h1 className="text-xl font-bold text-navy-900">No tenés acceso a esta sección</h1>
      <p className="text-sm text-navy-500">
        Tu usuario no tiene el rol necesario. Si creés que es un error, hablá con un administrador.
      </p>
      <Link
        to="/"
        className="mt-2 inline-flex h-10 items-center rounded-lg bg-accent-600 px-5 text-sm font-semibold text-white hover:bg-accent-700"
      >
        Volver al inicio
      </Link>
    </div>
  );
}
