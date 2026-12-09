import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Product } from "./types";

export type CartItem = {
  key: string;
  productId: string;
  name: string;
  size: string;
  unitPriceCents: number;
  quantity: number;
  /** Foto y colección, para mostrar el pedido. Opcionales: los pedidos guardados antes no las tienen. */
  image?: string;
  collection?: string | null;
};

type CartContextValue = {
  items: CartItem[];
  addItem: (product: Product, size: string, quantity: number) => void;
  updateQuantity: (key: string, quantity: number) => void;
  removeItem: (key: string) => void;
  clear: () => void;
  /** Ajusta el pedido guardado al catálogo vigente: precios, nombres y lo que ya no está. */
  reconcile: (products: Product[]) => void;
  totalCents: number;
  count: number;
};

const CartContext = createContext<CartContextValue | null>(null);

/**
 * El pedido se guarda en el navegador: quien arma un pedido y cierra la
 * pestaña lo encuentra igual al volver, en vez de empezar de cero.
 */
const KEY = "pepy:pedido";

function isCartItem(value: unknown): value is CartItem {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.key === "string" &&
    typeof v.productId === "string" &&
    typeof v.name === "string" &&
    typeof v.size === "string" &&
    typeof v.unitPriceCents === "number" &&
    typeof v.quantity === "number" &&
    v.quantity > 0
  );
}

function readSaved(): CartItem[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(value) ? value.filter(isCartItem) : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(readSaved);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch {
      // Sin almacenamiento el pedido vive lo que dura la visita.
    }
  }, [items]);

  const addItem = useCallback((product: Product, size: string, quantity: number) => {
    const key = `${product.id}::${size}`;
    setItems((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, quantity: i.quantity + quantity } : i));
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          name: product.name,
          size,
          unitPriceCents: product.priceCents,
          quantity,
          image: product.images[0]?.url,
          collection: product.collection,
        },
      ];
    });
  }, []);

  const updateQuantity = useCallback((key: string, quantity: number) => {
    setItems((prev) =>
      quantity <= 0 ? prev.filter((i) => i.key !== key) : prev.map((i) => (i.key === key ? { ...i, quantity } : i)),
    );
  }, []);

  const removeItem = useCallback((key: string) => setItems((prev) => prev.filter((i) => i.key !== key)), []);
  const clear = useCallback(() => setItems([]), []);

  // Un pedido guardado hace días puede tener un precio que cambió o un
  // talle que se dejó de hacer. El servidor recalcula todo al confirmar,
  // pero el total que se ve antes tiene que ser el real.
  const reconcile = useCallback((products: Product[]) => {
    const byId = new Map(products.map((p) => [p.id, p]));
    setItems((prev) => {
      const next = prev.flatMap((item) => {
        const product = byId.get(item.productId);
        if (!product || !product.sizes.includes(item.size)) return [];
        return [
          {
            ...item,
            name: product.name,
            unitPriceCents: product.priceCents,
            image: product.images[0]?.url,
            collection: product.collection,
          },
        ];
      });
      const same =
        next.length === prev.length &&
        next.every((n, i) => {
          const o = prev[i];
          return (
            n.unitPriceCents === o?.unitPriceCents &&
            n.name === o.name &&
            n.image === o.image &&
            n.collection === o.collection
          );
        });
      return same ? prev : next;
    });
  }, []);

  const totalCents = useMemo(() => items.reduce((sum, i) => sum + i.unitPriceCents * i.quantity, 0), [items]);
  const count = useMemo(() => items.reduce((sum, i) => sum + i.quantity, 0), [items]);

  const value = useMemo(
    () => ({ items, addItem, updateQuantity, removeItem, clear, reconcile, totalCents, count }),
    [items, addItem, updateQuantity, removeItem, clear, reconcile, totalCents, count],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within a CartProvider");
  return ctx;
}
