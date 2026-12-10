import type { ProductCategory } from "../../lib/types";
import type { CollectionSlug } from "../../../shared/collections";

export type AdminProductImage = { id: string; productId: string; r2Key: string; alt: string | null; sortOrder: number };

export type AdminProduct = {
  id: string;
  name: string;
  slug: string;
  category: ProductCategory;
  collection: CollectionSlug | null;
  description: string | null;
  priceCents: number;
  sizes: string[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
  images: AdminProductImage[];
  trackStock: boolean;
  costCents: number | null;
  minStock: number;
  stock: StockSummary | null;
};

export type SizeStock = { size: string; onHand: number; reserved: number; available: number };
export type StockSummary = {
  bySize: SizeStock[];
  onHand: number;
  reserved: number;
  available: number;
  low: boolean;
  outOfStock: boolean;
};

export type StockMove = {
  id: string;
  size: string;
  quantity: number;
  kind: "entrega" | "ingreso" | "ajuste" | "devolucion";
  note: string | null;
  createdAt: string;
  deliveryId: string | null;
  orderId: string | null;
  orderReference: string | null;
  by: string | null;
};

export type ProductInput = {
  name: string;
  category: ProductCategory;
  collection?: CollectionSlug | null;
  description?: string;
  priceCents: number;
  sizes: string[];
  active?: boolean;
  trackStock?: boolean;
  costCents?: number | null;
  minStock?: number;
};

async function adminFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", "X-Pepy-Admin": "1", ...init?.headers },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `Error ${res.status}`);
  }
  return (await res.json()) as T;
}

export function fetchAdminProducts(): Promise<AdminProduct[]> {
  return adminFetch<{ products: AdminProduct[] }>("/api/admin/products").then((d) => d.products);
}

export function createProduct(input: ProductInput): Promise<{ id: string }> {
  return adminFetch("/api/admin/products", { method: "POST", body: JSON.stringify(input) });
}

export function updateProduct(id: string, input: Partial<ProductInput>): Promise<void> {
  return adminFetch(`/api/admin/products/${id}`, { method: "PATCH", body: JSON.stringify(input) }).then(() => undefined);
}

export async function uploadProductImage(id: string, file: File): Promise<{ id: string; r2Key: string }> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`/api/admin/products/${id}/images`, {
    method: "POST",
    headers: { "X-Pepy-Admin": "1" },
    body: form,
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? "No se pudo subir la imagen");
  }
  return (await res.json()) as { id: string; r2Key: string };
}

export function deleteProductImage(productId: string, imageId: string): Promise<void> {
  return adminFetch(`/api/admin/products/${productId}/images/${imageId}`, { method: "DELETE" }).then(() => undefined);
}

export function fetchProductStock(id: string): Promise<{ stock: StockSummary; moves: StockMove[] }> {
  return adminFetch(`/api/admin/products/${id}/stock`);
}

export function moveStock(
  id: string,
  op: { kind: "ingreso" | "ajuste" | "devolucion"; lines: { size: string; quantity: number }[]; note?: string },
): Promise<{ ok: true; changed: number }> {
  return adminFetch(`/api/admin/products/${id}/stock`, { method: "POST", body: JSON.stringify(op) });
}
