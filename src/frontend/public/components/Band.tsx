import { goToCatalog } from "../../lib/anchors";

export function Band() {
  return (
    <section className="band">
      <img
        src="/img/hero-pepy.webp"
        alt="Campaña Otoño 2026 de Pepy"
        fetchPriority="high"
      />
      <div className="band__fade" aria-hidden="true" />
      <div className="band__copy">
        <h1 className="display band__title">Sentite muy vos</h1>
        <a className="btn" href="#catalogo" onClick={goToCatalog}>
          Ver la colección <span aria-hidden="true">→</span>
        </a>
      </div>
    </section>
  );
}
