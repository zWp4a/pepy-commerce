import type { CollectionSlug } from "../../shared/collections";

export type ProductCategory = "conjuntos" | "bodies" | "corpinos" | "pijamas" | "accesorios" | "regalos";

export type Product = {
  id: string;
  name: string;
  slug: string;
  category: ProductCategory;
  collection: CollectionSlug | null;
  description: string | null;
  priceCents: number;
  sizes: string[];
  images: { url: string; alt: string | null }[];
  /** Talles agotados (solo productos que controlan stock). */
  soldOut?: string[];
  /** Talles con pocas unidades. */
  lowSizes?: string[];
  /** Dado de alta hace menos de 30 días. Lo calcula el servidor. */
  isNew?: boolean;
};

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  conjuntos: "Conjuntos",
  bodies: "Bodies",
  corpinos: "Corpiños",
  pijamas: "Pijamas",
  accesorios: "Accesorios",
  regalos: "Regalos",
};
