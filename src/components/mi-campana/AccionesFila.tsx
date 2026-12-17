export default function AccionesFila({ onEditar }: { onEditar?: () => void }) {
  return (
    <div className="mc-actions">
      <button type="button" className="mc-icon-btn" disabled={!onEditar} title={onEditar ? "Editar" : "Editar todavía no está disponible"} aria-label="Editar" onClick={onEditar}>
        <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 20h4l10-10-4-4L4 16z" />
        </svg>
      </button>
      <button type="button" className="mc-icon-btn" disabled title="Eliminar todavía no está disponible" aria-label="Eliminar">
        <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M5 7h14M9 7V5h6v2M8 7l1 13h6l1-13" />
        </svg>
      </button>
    </div>
  );
}
