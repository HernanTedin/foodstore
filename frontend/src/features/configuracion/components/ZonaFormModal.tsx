import { useState } from "react";

import { EntityFormModal } from "@/shared/components/EntityFormModal";
import { mensajeError } from "@/shared/lib/mensajeError";
import { Input } from "@/shared/ui/Input";

import { useConfigMutations } from "../hooks/useLocal";
import type { Zona } from "../types/configuracion";
import { BOTON_SECUNDARIO } from "./estilos";

interface Props {
  /** null = crear una nueva; con datos = editar. */
  zona: Zona | null;
  onClose: () => void;
  onGuardada: (nombre: string) => void;
}

/** Convierte el texto "lat, lng" (un punto por línea) en una lista de puntos, o un error. */
function leerPuntos(texto: string): number[][] | string {
  const lineas = texto.split("\n").map((l) => l.trim()).filter(Boolean);
  const puntos: number[][] = [];
  for (const [i, linea] of lineas.entries()) {
    const partes = linea.split(/[,;\s]+/).filter(Boolean).map(Number);
    if (partes.length !== 2 || partes.some(Number.isNaN))
      return `La línea ${i + 1} no es "latitud, longitud".`;
    const [lat, lng] = partes;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return `La línea ${i + 1} tiene coordenadas fuera de rango.`;
    puntos.push([lat, lng]);
  }
  if (puntos.length < 3) return "El área necesita al menos 3 puntos.";
  return puntos;
}

export function ZonaFormModal({ zona, onClose, onGuardada }: Props) {
  const { guardarZona } = useConfigMutations();
  const [nombre, setNombre] = useState(zona?.nombre ?? "");
  const [puntos, setPuntos] = useState(zona?.poligono.map(([lat, lng]) => `${lat}, ${lng}`).join("\n") ?? "");
  const [tarifaBase, setTarifaBase] = useState(zona?.tarifa_base ?? "0");
  const [tarifaKm, setTarifaKm] = useState(zona?.tarifa_por_km ?? "0");
  const [minimo, setMinimo] = useState(zona?.pedido_minimo ?? "0");
  const [activo, setActivo] = useState(zona?.activo ?? true);
  const [error, setError] = useState<string | null>(null);

  // Útil para marcar el área recorriendo sus esquinas con el celular.
  function agregarMiUbicacion() {
    navigator.geolocation?.getCurrentPosition(
      (pos) =>
        setPuntos((t) => `${t.trim() ? `${t.trim()}\n` : ""}${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`),
      () => setError("No pudimos obtener la ubicación."),
    );
  }

  function enviar() {
    if (!nombre.trim()) return setError("El nombre es obligatorio.");
    const poligono = leerPuntos(puntos);
    if (typeof poligono === "string") return setError(poligono);
    const montos = [tarifaBase, tarifaKm, minimo].map(Number);
    if (montos.some((m) => Number.isNaN(m) || m < 0)) return setError("Las tarifas y el pedido mínimo deben ser números de 0 en adelante.");
    setError(null);
    guardarZona.mutate(
      {
        id: zona?.id,
        datos: { nombre: nombre.trim(), poligono, tarifa_base: montos[0], tarifa_por_km: montos[1], pedido_minimo: montos[2], activo },
      },
      { onSuccess: () => onGuardada(nombre.trim()), onError: (e) => setError(mensajeError(e)) },
    );
  }

  return (
    <EntityFormModal
      open
      wide
      mode={zona ? "edicion" : "alta"}
      entityName="zona"
      submitting={guardarZona.isPending}
      error={error}
      onClose={onClose}
      onSubmit={enviar}
    >
      <Input label="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} hint="Por ejemplo: Centro, Zona norte." />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="puntos" className="text-sm font-medium text-navy-900">
          Área (un punto por línea: latitud, longitud)
        </label>
        <textarea
          id="puntos"
          rows={6}
          value={puntos}
          onChange={(e) => setPuntos(e.target.value)}
          placeholder={"-33.525, -69.075\n-33.525, -68.960\n-33.610, -68.960\n-33.610, -69.075"}
          className="rounded-lg border border-surface-border bg-surface px-3 py-2 font-mono text-sm focus-visible:ring-2 focus-visible:ring-accent-600 focus-visible:outline-none"
        />
        <p className="text-xs text-navy-500">
          Son las esquinas del área, en orden. Podés copiarlas de Google Maps (clic derecho sobre el mapa) o agregar
          tu ubicación parado en cada esquina.
        </p>
        <button type="button" onClick={agregarMiUbicacion} className={`${BOTON_SECUNDARIO} self-start`}>
          📍 Agregar mi ubicación como punto
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Input label="Tarifa base ($)" inputMode="decimal" value={tarifaBase} onChange={(e) => setTarifaBase(e.target.value)} />
        <Input label="Por km ($)" inputMode="decimal" value={tarifaKm} onChange={(e) => setTarifaKm(e.target.value)} />
        <Input label="Pedido mínimo ($)" inputMode="decimal" value={minimo} onChange={(e) => setMinimo(e.target.value)} />
      </div>
      <p className="text-xs text-navy-500">Costo del envío = tarifa base + kilómetros desde el local × tarifa por km.</p>
      <label className="flex items-center gap-2 text-sm text-navy-700">
        <input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} />
        Zona activa (se hacen envíos)
      </label>
    </EntityFormModal>
  );
}
