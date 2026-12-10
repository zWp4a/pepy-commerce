import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { fetchProducts } from "../../lib/api-client";
import type { Product } from "../../lib/types";
import { CartProvider, useCart } from "../../lib/cart-context";
import { SmoothScrollProvider, smoothScrollTo } from "../../lib/SmoothScrollProvider";
import { Header } from "../components/Header";
import { Catalog, type Tab } from "../components/Catalog";
import { ProductSheet } from "../components/ProductSheet";
import { ServicesStrip } from "../components/ServicesStrip";
import { Footer } from "../components/Footer";
import { MenuOverlay } from "../components/MenuOverlay";
import { OrderPanel } from "../components/OrderPanel";
import { SizeGuideModal } from "../components/SizeGuideModal";
import { HelpPanel, FloatingBar } from "../components/HelpPanel";
import { Toast } from "../components/Toast";

type Overlay = "menu" | "cart" | "sizes" | "help" | null;

const BASE_TITLE = "Pepy — Lencería";

/**
 * Tres piezas para armar el conjunto alrededor de la que se mira: primero
 * las de su misma colección que sean otra prenda, después otras prendas de
 * cualquier colección, y al final lo que quede.
 */
function pairsFor(product: Product | null, products: Product[]): Product[] {
  if (!product) return [];
  const rank = (p: Product) => {
    const sameColl = product.collection !== null && p.collection === product.collection;
    const otherKind = p.category !== product.category;
    return sameColl && otherKind ? 0 : otherKind ? 1 : sameColl ? 2 : 3;
  };
  return products
    .filter((p) => p.id !== product.id)
    .map((p, i) => ({ p, r: rank(p), i }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .slice(0, 3)
    .map(({ p }) => p);
}

function Store() {
  const { slug } = useParams();
  const { reconcile } = useCart();

  const [products, setProducts] = useState<Product[]>([]);
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");

  const [tab, setTab] = useState<Tab>("todo");
  const [query, setQuery] = useState("");

  const [overlay, setOverlay] = useState<Overlay>(null);
  const [sheetProduct, setSheetProduct] = useState<Product | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    fetchProducts()
      .then((data) => {
        setProducts(data);
        setStatus("ok");
        reconcile(data);
        // Un link a /producto/:slug abre la ficha sobre el catálogo.
        if (slug) setSheetProduct(data.find((p) => p.slug === slug) ?? null);
      })
      .catch(() => setStatus("error"));
    // Solo al entrar: el slug después lo escribe la propia ficha.
  }, []);

  // La dirección acompaña a la ficha abierta, así se puede copiar y compartir
  // desde la barra del navegador. Se reemplaza en vez de apilar: el botón
  // "atrás" sale de la tienda, no recorre cada ficha que se miró.
  useEffect(() => {
    if (status !== "ok") return;
    const path = sheetProduct ? `/producto/${sheetProduct.slug}` : "/";
    if (window.location.pathname !== path) window.history.replaceState(null, "", path);
    document.title = sheetProduct ? `${sheetProduct.name} · Pepy` : BASE_TITLE;
  }, [sheetProduct, status]);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const showToast = useCallback((message: string, ms = 2400) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), ms);
  }, []);

  const close = useCallback(() => setOverlay(null), []);

  const openCart = useCallback(() => {
    setToast(null);
    setOverlay("cart");
  }, []);

  const onAdded = useCallback(
    (product: Product, size: string) => {
      const label = size === "Único" ? product.name : `${product.name} · ${size}`;
      showToast(`Agregado: ${label}`);
    },
    [showToast],
  );

  const scrollToCatalog = useCallback(() => {
    const target = document.getElementById("catalogo");
    if (target) smoothScrollTo(target);
  }, []);

  const pickTab = useCallback(
    (next: Tab) => {
      setTab(next);
      setOverlay(null);
      scrollToCatalog();
    },
    [scrollToCatalog],
  );

  const pairs = useMemo(() => pairsFor(sheetProduct, products), [sheetProduct, products]);

  return (
    <SmoothScrollProvider>
      <div className="pepy">
        <Header
          query={query}
          onQueryChange={setQuery}
          onSearchSubmit={scrollToCatalog}
          onMenuClick={() => setOverlay("menu")}
          onCartClick={openCart}
        />

        <main className="store">
          <h1 className="sr">Pepy · Lencería con envíos a todo Uruguay</h1>
          {status === "loading" && (
            <div className="pepy-wrap" id="catalogo">
              <div className="store-grid store-grid--ghost" aria-label="Cargando el catálogo">
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className="ghost" />
                ))}
              </div>
            </div>
          )}

          {status === "error" && (
            <div className="pepy-wrap" id="catalogo">
              <p className="prose" style={{ textAlign: "center", paddingBlock: "90px" }}>
                No pudimos cargar el catálogo. Probá de nuevo en unos minutos.
              </p>
            </div>
          )}

          {status === "ok" && (
            <Catalog
              products={products}
              query={query}
              tab={tab}
              onTabChange={setTab}
              onOpenProduct={setSheetProduct}
              onAdded={onAdded}
            />
          )}

          <ServicesStrip />
        </main>

        <Footer onOpenSizes={() => setOverlay("sizes")} onOpenHelp={() => setOverlay("help")} />

        <FloatingBar onHelp={() => setOverlay("help")} onCart={openCart} />

        <MenuOverlay
          open={overlay === "menu"}
          onClose={close}
          onPickTab={pickTab}
          onOpenSizes={() => setOverlay("sizes")}
          onOpenHelp={() => setOverlay("help")}
        />

        <ProductSheet
          product={sheetProduct}
          related={pairs}
          onClose={() => setSheetProduct(null)}
          onAdded={onAdded}
          onSwap={setSheetProduct}
          onShared={showToast}
          onOpenSizes={() => {
            setSheetProduct(null);
            setOverlay("sizes");
          }}
        />

        <OrderPanel open={overlay === "cart"} onClose={close} />
        <SizeGuideModal open={overlay === "sizes"} onClose={close} />
        <HelpPanel open={overlay === "help"} onClose={close} />

        <Toast message={toast} />
      </div>
    </SmoothScrollProvider>
  );
}

export default function Home() {
  return (
    <CartProvider>
      <Store />
    </CartProvider>
  );
}
