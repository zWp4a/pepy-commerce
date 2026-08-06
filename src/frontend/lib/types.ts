export type ProductCategory = "conjuntos" | "bodies" | "corpinos" | "pijamas" | "accesorios" | "regalos";

export type Product = {
  id: string;
  name: string;
  slug: string;
  category: ProductCategory;
  description: string | null;
  priceCents: number;
  sizes: string[];
  images: { url: string; alt: string | null }[];
};

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  conjuntos: "Conjuntos",
  bodies: "Bodies",
  corpinos: "Corpiños",
  pijamas: "Pijamas",
  accesorios: "Accesorios",
  regalos: "Regalos",
};
