import { useEffect, useRef, type ReactNode } from "react";

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Ventana más ancha, para formularios con muchas secciones. */
  wide?: boolean;
  footer?: ReactNode;
}

/** Ventana modal basada en <dialog>: el foco y la tecla Escape ya vienen resueltos. */
export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  wide = false,
}: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      // Tocar fuera de la ventana (el fondo oscuro) la cierra.
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-labelledby="modal-titulo"
      className={`m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] overflow-y-auto ${wide ? "max-w-2xl" : "max-w-md"} rounded-xl border border-surface-border bg-surface p-0 text-navy-900 shadow-xl backdrop:bg-navy-900/50`}
    >
      <div className="p-4 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <h2 id="modal-titulo" className="text-lg font-semibold">
            {title}
          </h2>
          {/* En el celular no hay tecla Escape: la X es la salida segura. */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="-mr-2 -mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-full text-xl leading-none text-navy-500 hover:bg-surface-muted"
          >
            ×
          </button>
        </div>
        <div className="mt-3 text-sm text-navy-700">{children}</div>
      </div>
      {footer && (
        <div className="flex flex-col-reverse gap-3 border-t border-surface-border px-4 py-4 sm:flex-row sm:justify-end sm:px-6 [&>button]:w-full sm:[&>button]:w-auto">
          {footer}
        </div>
      )}
    </dialog>
  );
}
