import { fadeLeft } from "../../lib/motion";
import { Reveal } from "./Reveal";

export function BrandSection() {
  return (
    <section id="esencia" className="border-y border-ink/5 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <Reveal variants={fadeLeft}>
          <p className="text-xs font-medium tracking-[0.2em] text-pepy uppercase">La esencia Pepy</p>
          <h2 className="mt-4 max-w-2xl font-serif text-3xl leading-tight text-ink sm:text-5xl">
            Lo íntimo también puede ser una forma de expresión.
          </h2>
          <p className="mt-6 max-w-xl text-ink/70">
            Creemos en prendas que no disfrazan: acompañan. Seleccionamos cada modelo pensando en cuerpos reales,
            días reales y esa confianza que empieza por una misma.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
