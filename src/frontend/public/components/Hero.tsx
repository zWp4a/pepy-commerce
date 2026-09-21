export function Hero() {
  return (
    <section className="hero" id="top">
      <img
        src="/img/hero-pepy.webp"
        alt="Modelo con conjunto de encaje azul de la colección Otoño 2026 de Pepy"
        fetchPriority="high"
      />
      <div className="hero__veil" aria-hidden="true" />
      <div className="hero__copy">
        <h1 className="hero__title">Sentite muy vos</h1>
        <p className="hero__kicker">Colección Otoño 2026</p>
        <a className="btn btn--onphoto hero__cta" href="#seleccion">
          Descubrir <span aria-hidden="true">→</span>
        </a>
      </div>
    </section>
  );
}
