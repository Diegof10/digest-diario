export default function CargaPanel() {
  return (
    <div className="mc-carga" role="status" aria-live="polite">
      <span className="mc-spinner" aria-hidden="true" />
      <p>Cargando...</p>
      <div className="mc-skel" />
      <div className="mc-skel mc-skel-corta" />
      <div className="mc-skel-grid">
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}
