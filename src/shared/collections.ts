/**
 * Las colecciones de Pepy.
 *
 * Cada una tiene su tipografía y su color, que se usan en el catálogo
 * (pestaña, cabecera y nombre de cada prenda) y en la ficha. Viven en el
 * código y no en la base porque cada letra hay que cargarla en index.html:
 * sumar una colección es agregar una entrada acá y su fuente allá.
 *
 * Los nombres y las frases son PROVISORIOS: están para ver cómo se siente
 * la idea, no son una decisión de marca. Otros nombres que se pueden usar:
 * Rubí, Seda, Jazmín, Terciopelo, Azahar, Bruma, Cereza, Gardenia, Luna.
 *
 * El slug es lo que se guarda en la base: no cambiarlo una vez que haya
 * productos cargados con él. El nombre visible sí se puede cambiar.
 */

export type Collection = {
  slug: string;
  name: string;
  tagline: string;
  /** Pila de `font-family`; la primera fuente se carga en index.html. */
  font: string;
  fontStyle: "normal" | "italic";
  fontWeight: number;
  /**
   * Las cursivas tienen la letra minúscula mucho más chica que una serif:
   * a igual tamaño se leen como de otra jerarquía. Esto las empareja.
   */
  scale: number;
  /** Color del nombre: legible sobre el crema (contraste AA o más). */
  accent: string;
  /** Fondo suave de la cabecera de la colección. */
  tint: string;
};

export const COLLECTIONS = [
  {
    slug: "pasion",
    name: "Pasión",
    tagline: "Encaje negro y rojo vino. Para las noches que no se improvisan.",
    font: "'Great Vibes', cursive",
    fontStyle: "normal",
    fontWeight: 400,
    scale: 1.45,
    accent: "#7A1F2B",
    tint: "#F2E4E1",
  },
  {
    slug: "amatista",
    name: "Amatista",
    tagline: "Violetas profundos y transparencias. Misteriosa, nunca obvia.",
    font: "'Fraunces', serif",
    fontStyle: "italic",
    fontWeight: 400,
    scale: 1,
    accent: "#5B3B7A",
    tint: "#ECE5F0",
  },
  {
    slug: "medianoche",
    name: "Medianoche",
    tagline: "Azul noche y líneas limpias. Lo de todos los días, pero mejor.",
    font: "'Bodoni Moda', serif",
    fontStyle: "italic",
    fontWeight: 400,
    scale: 1,
    accent: "#24244F",
    tint: "#E6E6EF",
  },
  {
    slug: "perla",
    name: "Perla",
    tagline: "Marfil, champagne y seda. Suave como un domingo.",
    font: "'Allura', cursive",
    fontStyle: "normal",
    fontWeight: 400,
    scale: 1.5,
    accent: "#6E5338",
    tint: "#F3ECE1",
  },
] as const satisfies readonly Collection[];

export type CollectionSlug = (typeof COLLECTIONS)[number]["slug"];

export const COLLECTION_SLUGS = COLLECTIONS.map((c) => c.slug) as [CollectionSlug, ...CollectionSlug[]];

const BY_SLUG = new Map<string, Collection>(COLLECTIONS.map((c) => [c.slug, c]));

export function getCollection(slug: string | null | undefined): Collection | undefined {
  return slug ? BY_SLUG.get(slug) : undefined;
}

/**
 * Variables CSS para pintar algo con la letra de su colección. Sin
 * colección, no devuelve nada y queda la serif de siempre.
 */
export function collectionVars(c: Collection | undefined): Record<string, string> {
  if (!c) return {};
  return {
    "--c-font": c.font,
    "--c-style": c.fontStyle,
    "--c-weight": String(c.fontWeight),
    "--c-scale": String(c.scale),
    "--c-accent": c.accent,
    "--c-tint": c.tint,
  };
}
