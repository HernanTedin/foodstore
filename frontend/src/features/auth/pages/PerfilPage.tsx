import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";

import { mensajeError } from "@/shared/lib/mensajeError";
import { Input } from "@/shared/ui/Input";
import { useAuthStore } from "@/store/authStore";

import { authApi } from "@/shared/api/authApi";
import { requisitosPendientes } from "../types/auth";

const TARJETA = "flex flex-col gap-4 rounded-xl border border-surface-border bg-surface p-4 sm:p-5";
const BOTON =
  "h-10 self-start rounded-lg bg-accent-600 px-4 text-sm font-semibold text-white hover:bg-accent-700 disabled:opacity-60";

/** Mi perfil: datos propios y cambio de contraseña. Disponible para todos los roles. */
export default function PerfilPage() {
  const navigate = useNavigate();
  const usuario = useAuthStore((s) => s.usuario);
  const setUsuario = useAuthStore((s) => s.setUsuario);
  const clearSession = useAuthStore((s) => s.clearSession);

  const [nombre, setNombre] = useState(usuario?.nombre ?? "");
  const [apellido, setApellido] = useState(usuario?.apellido ?? "");
  const [telefono, setTelefono] = useState(usuario?.telefono ?? "");
  const [errorDatos, setErrorDatos] = useState<string | null>(null);

  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [repetida, setRepetida] = useState("");
  const [errorClave, setErrorClave] = useState<string | null>(null);

  const guardarDatos = useMutation({ mutationFn: authApi.actualizarPerfil });
  const cambiarClave = useMutation({
    mutationFn: (v: { actual: string; nueva: string }) => authApi.cambiarPassword(v.actual, v.nueva),
  });

  function enviarDatos(e: FormEvent) {
    e.preventDefault();
    if (!nombre.trim() || !apellido.trim()) return setErrorDatos("Nombre y apellido son obligatorios.");
    setErrorDatos(null);
    guardarDatos.mutate(
      { nombre: nombre.trim(), apellido: apellido.trim(), telefono: telefono.trim() || null },
      {
        onSuccess: (u) => {
          setUsuario(u);
          navigate("/success", { state: { title: "Datos actualizados", message: "Tus datos se guardaron.", to: "/perfil", cta: "Volver a mi perfil" } });
        },
        onError: (err) => setErrorDatos(mensajeError(err)),
      },
    );
  }

  function enviarClave(e: FormEvent) {
    e.preventDefault();
    const faltan = requisitosPendientes(nueva);
    if (!actual) return setErrorClave("Escribí tu contraseña actual.");
    if (faltan.length) return setErrorClave(`La nueva contraseña necesita: ${faltan.join(", ")}.`);
    if (nueva !== repetida) return setErrorClave("Las dos contraseñas nuevas no coinciden.");
    setErrorClave(null);
    cambiarClave.mutate(
      { actual, nueva },
      {
        onSuccess: () => {
          // El backend cerró todas las sesiones: hay que volver a ingresar.
          clearSession();
          navigate("/login", { replace: true });
        },
        onError: (err) => setErrorClave(mensajeError(err)),
      },
    );
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <h1 className="text-2xl font-bold text-navy-900">Mi perfil</h1>

      <form onSubmit={enviarDatos} className={TARJETA} noValidate>
        <div>
          <h2 className="font-semibold text-navy-900">Tus datos</h2>
          <p className="text-sm text-navy-500">
            El teléfono lo usa el local para comunicarse por tus pedidos (por ejemplo, para pasarte los datos de una transferencia).
          </p>
        </div>
        <Input label="Email" value={usuario?.email ?? ""} disabled hint="El email no se puede cambiar." />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="given-name" />
          <Input label="Apellido" value={apellido} onChange={(e) => setApellido(e.target.value)} autoComplete="family-name" />
        </div>
        <Input label="Teléfono" type="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} autoComplete="tel" hint="Por ejemplo: 261 555-1234" />
        {errorDatos && <p role="alert" className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-red-800">{errorDatos}</p>}
        <button type="submit" disabled={guardarDatos.isPending} className={BOTON}>
          {guardarDatos.isPending ? "Guardando…" : "Guardar datos"}
        </button>
      </form>

      <form onSubmit={enviarClave} className={TARJETA} noValidate>
        <div>
          <h2 className="font-semibold text-navy-900">Cambiar contraseña</h2>
          <p className="text-sm text-navy-500">
            Al cambiarla se cierran tus sesiones en todos los dispositivos y vas a tener que volver a ingresar.
          </p>
        </div>
        <Input label="Contraseña actual" type="password" value={actual} onChange={(e) => setActual(e.target.value)} autoComplete="current-password" />
        <Input
          label="Contraseña nueva"
          type="password"
          value={nueva}
          onChange={(e) => setNueva(e.target.value)}
          autoComplete="new-password"
          hint="Al menos 12 caracteres, una mayúscula, un número y un símbolo."
        />
        <Input label="Repetí la contraseña nueva" type="password" value={repetida} onChange={(e) => setRepetida(e.target.value)} autoComplete="new-password" />
        {errorClave && <p role="alert" className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-red-800">{errorClave}</p>}
        <button type="submit" disabled={cambiarClave.isPending} className={BOTON}>
          {cambiarClave.isPending ? "Cambiando…" : "Cambiar contraseña"}
        </button>
      </form>
    </div>
  );
}
