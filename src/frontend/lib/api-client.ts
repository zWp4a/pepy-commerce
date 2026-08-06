import type { Product } from "./types";
import type { CreateOrderInput } from "../../shared/order";

export async function fetchProducts(): Promise<Product[]> {
  const res = await fetch("/api/products");
  if (!res.ok) throw new Error("No se pudo cargar el catálogo");
  const data = (await res.json()) as { products: Product[] };
  return data.products;
}

export type CreateOrderResult = { id: string };

export async function createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
  const res = await fetch("/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? "No se pudo enviar el pedido");
  }
  return (await res.json()) as CreateOrderResult;
}
