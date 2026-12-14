import { useState } from "react";

import { EntityFormModal } from "@/shared/components/EntityFormModal";
import { mensajeError } from "@/shared/lib/mensajeError";
import { Input } from "@/shared/ui/Input";

import { useDireccionesMutations } from "@/shared/hooks/useDirecciones";
import type { Direccion } from "@/shared/types/direcciones";

interface Props {
  /** null = crear una nueva; con datos = editar. */
  direccion: Direccion | null;
  onClose: () => void;
}

export function DireccionFormModal({ direccion, onClose }: Props) {
  const { guardar } = useDireccionesMutations();
  const [alias, setAlias] = useState(direccion?.alias ?? "");
  const [linea1, setLinea1] = useState(direccion?.linea1 ?? "");
  const [linea2, setLinea2] = useState(direccion?.linea2 ?? "");
  const [ciudad, setCiudad] = useState(direccion?.ciudad ?? "");
  const [provincia, setProvincia] = useState(direccion?.provincia ?? "");
  const [codigoPostal, setCodigoPostal] = useState(
    direccion?.codigo_postal ?? "",
  );

  // Ubicación para calcular el envío: se toma del celular, nadie escribe coordenadas.
  const [lat, setLat] = useState<number | null>(direccion?.lat ?? null);
  const [lng, setLng] = useState<number | null>(direccion?.lng ?? null);
  const [ubicando, setUbicando] = useState(false);
  const [avisoUbicacion, setAvisoUbicacion] = useState<string | null>(null);

  const [principal, setPrincipal] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function usarMiUbicacion() {
    if (!("geolocation" in navigator)) {
      setAvisoUbicacion("Tu navegador no permite obtener la ubicación.");
      return;
    }
    setUbicando(true);
    setAvisoUbicacion(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude);
        setLng(pos.coords.longitude);
        setUbicando(false);
      },
      () => {
        setUbicando(false);
        setAvisoUbicacion(
          "No pudimos obtener tu ubicación. Revisá que el navegador tenga permiso para usarla.",
        );
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  function enviar() {
    if (!linea1.trim()) {
      setError("La dirección (calle y número) es obligatoria.");
      return;
    }

    setError(null);
    guardar.mutate(
      {
        id: direccion?.id,
        es_principal: principal,
        datos: {
          alias: alias.trim() || null,
          linea1: linea1.trim(),
          linea2: linea2.trim() || null,
          ciudad: ciudad.trim() || null,
          provincia: provincia.trim() || null,
          codigo_postal: codigoPostal.trim() || null,
          lat,
          lng,
        },
      },
      { onSuccess: onClose, onError: (e) => setError(mensajeError(e)) },
    );
  }

  return (
    <EntityFormModal
      open
      mode={direccion ? "edicion" : "alta"}
      entityName="dirección"
      submitting={guardar.isPending}
      error={error}
      onClose={onClose}
      onSubmit={enviar}
    >
      <Input
        label="Alias"
        value={alias}
        onChange={(e) => setAlias(e.target.value)}
        hint="Por ejemplo: Casa, Trabajo."
      />
      <Input
        label="Calle y número"
        value={linea1}
        onChange={(e) => setLinea1(e.target.value)}
      />
      <Input
        label="Piso, depto u otros datos"
        value={linea2}
        onChange={(e) => setLinea2(e.target.value)}
      />
      <Input
        label="Ciudad"
        value={ciudad}
        onChange={(e) => setCiudad(e.target.value)}
      />
      <Input
        label="Provincia"
        value={provincia}
        onChange={(e) => setProvincia(e.target.value)}
      />
      <Input
        label="Código postal"
        value={codigoPostal}
        onChange={(e) => setCodigoPostal(e.target.value)}
      />

      <div className="flex flex-col gap-2 rounded-lg border border-surface-border p-3">
        <p className="text-sm font-medium text-navy-900">Ubicación para el envío</p>
        <p className="text-xs text-navy-500">
          Hace falta para calcular el costo de envío. Tocá el botón estando en el lugar de entrega.
        </p>
        {lat !== null && lng !== null ? (
          <p className="text-sm text-success-600">✓ Ubicación guardada</p>
        ) : (
          <p className="text-sm text-navy-500">Sin ubicación: solo podrás elegir retiro en el local.</p>
        )}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={usarMiUbicacion}
            disabled={ubicando}
            className="h-10 rounded-lg border border-surface-border px-4 text-sm font-medium text-navy-900 hover:bg-surface-muted disabled:opacity-60"
          >
            {ubicando ? "Buscando…" : "📍 Usar mi ubicación"}
          </button>
          {lat !== null && (
            <button
              type="button"
              onClick={() => {
                setLat(null);
                setLng(null);
              }}
              className="h-10 rounded-lg px-4 text-sm font-medium text-danger-600 hover:bg-surface-muted"
            >
              Quitar
            </button>
          )}
        </div>
        {avisoUbicacion && (
          <p role="alert" className="text-sm text-danger-600">
            {avisoUbicacion}
          </p>
        )}
      </div>

      {!direccion && (
        <label className="flex items-center gap-2 text-sm text-navy-700">
          <input
            type="checkbox"
            checked={principal}
            onChange={(e) => setPrincipal(e.target.checked)}
          />
          Usar como dirección principal
        </label>
      )}
    </EntityFormModal>
  );
}
