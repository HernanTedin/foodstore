import { useState } from "react";

import { mensajeError } from "@/shared/lib/mensajeError";
import { Input } from "@/shared/ui/Input";

import { useConfigMutations } from "../hooks/useLocal";
import type { LocalConfig } from "../types/configuracion";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CAMPO, ERROR, TARJETA } from "./estilos";
import { useResultado } from "./useResultado";

const ZONAS_HORARIAS = [
  "America/Argentina/Buenos_Aires",
  "America/Argentina/Mendoza",
  "America/Argentina/Cordoba",
  "America/Argentina/Salta",
  "America/Argentina/Ushuaia",
  "America/Montevideo",
  "America/Santiago",
];

/** Datos del local: nombre, zona horaria y punto de origen para calcular la distancia del envío. */
export function LocalForm({ local }: { local: LocalConfig }) {
  const { guardarLocal } = useConfigMutations();
  const resultado = useResultado("local");
  const [nombre, setNombre] = useState(local.nombre);
  const [zona, setZona] = useState(local.zona_horaria);
  const [direccion, setDireccion] = useState(local.direccion_origen ?? "");
  const [lat, setLat] = useState(local.lat_origen?.toString() ?? "");
  const [lng, setLng] = useState(local.lng_origen?.toString() ?? "");
  const [error, setError] = useState<string | null>(null);

  function usarMiUbicacion() {
    navigator.geolocation?.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
      },
      () => setError("No pudimos obtener la ubicación. Revisá el permiso del navegador."),
    );
  }

  function guardar() {
    const latN = lat === "" ? null : Number(lat);
    const lngN = lng === "" ? null : Number(lng);
    if (!nombre.trim()) return setError("El nombre es obligatorio.");
    if ((latN === null) !== (lngN === null) || Number.isNaN(latN) || Number.isNaN(lngN))
      return setError("Completá latitud y longitud (o dejá las dos vacías).");
    setError(null);
    guardarLocal.mutate(
      {
        nombre: nombre.trim(),
        zona_horaria: zona,
        direccion_origen: direccion.trim() || null,
        lat_origen: latN,
        lng_origen: lngN,
      },
      {
        onSuccess: () => resultado(true, "Local actualizado", "Los datos del local se guardaron."),
        onError: (e) => resultado(false, "No se pudo guardar", mensajeError(e)),
      },
    );
  }

  return (
    <section className={TARJETA}>
      <div>
        <h2 className="font-semibold text-navy-900">Datos del local</h2>
        <p className="text-sm text-navy-500">
          La dirección se muestra a quien retira. La ubicación es el punto desde donde se mide la
          distancia de cada envío.
        </p>
      </div>
      <Input label="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} />
      <label className="flex flex-col gap-1.5 text-sm font-medium text-navy-900">
        Zona horaria
        <select value={zona} onChange={(e) => setZona(e.target.value)} className={CAMPO}>
          {!ZONAS_HORARIAS.includes(zona) && <option value={zona}>{zona}</option>}
          {ZONAS_HORARIAS.map((z) => (
            <option key={z} value={z}>
              {z}
            </option>
          ))}
        </select>
        <span className="text-xs font-normal text-navy-500">
          Los horarios de apertura se evalúan en esta zona, no en la del servidor.
        </span>
      </label>
      <Input label="Dirección" value={direccion} onChange={(e) => setDireccion(e.target.value)} />
      <div className="grid grid-cols-2 gap-3">
        <Input label="Latitud" inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} />
        <Input label="Longitud" inputMode="decimal" value={lng} onChange={(e) => setLng(e.target.value)} />
      </div>
      <button type="button" onClick={usarMiUbicacion} className={`${BOTON_SECUNDARIO} self-start`}>
        📍 Usar mi ubicación actual
      </button>
      {error && <p role="alert" className={ERROR}>{error}</p>}
      <button type="button" onClick={guardar} disabled={guardarLocal.isPending} className={`${BOTON_PRIMARIO} self-start`}>
        {guardarLocal.isPending ? "Guardando…" : "Guardar datos del local"}
      </button>
    </section>
  );
}
