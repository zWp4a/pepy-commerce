import { useCallback, useEffect, useRef, useState } from "react";
import { fetchProducts } from "../../lib/api-client";
import type { Product, ProductCategory } from "../../lib/types";
import { CartProvider } from "../../lib/cart-context";
import { SmoothScrollProvider, smoothScrollTo } from "../../lib/SmoothScrollProvider";
import { Header } from "../components/Header";
import { Band } from "../components/Band";
import { Catalog } from "../components/Catalog";
import { ProductSheet } from "../components/ProductSheet";
import { ServicesStrip } from "../components/ServicesStrip";
import { Footer } from "../components/Footer";
import { MenuOverlay } from "../components/MenuOverlay";
import { OrderPanel } from "../components/OrderPanel";
import { SizeGuideModal } from "../components/SizeGuideModal";
import { HelpPanel, HelpButton } from "../components/HelpPanel";
import { Toast } from "../components/Toast";

type Overlay = "menu" | "cart" | "sizes" | "help" | null;
type Tab = "todo" | ProductCategory;

export default function Home() {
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
      })
      .catch(() => setStatus("error"));
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  const close = useCallback(() => setOverlay(null), []);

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

  return (
    <CartProvider>
      <SmoothScrollProvider>
        <div className="pepy">
          <Header
            query={query}
            onQueryChange={setQuery}
            onSearchSubmit={scrollToCatalog}
            onMenuClick={() => setOverlay("menu")}
            onCartClick={() => setOverlay("cart")}
          />

          <main>
            <Band />

            {status === "loading" && (
              <div className="pepy-wrap" id="catalogo">
                <p className="prose" style={{ textAlign: "center", paddingBlock: "90px" }}>
                  Cargando el catálogo…
                </p>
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
              />
            )}

            <ServicesStrip />
          </main>

          <Footer onOpenSizes={() => setOverlay("sizes")} onOpenHelp={() => setOverlay("help")} />

          <HelpButton onClick={() => setOverlay("help")} />

          <MenuOverlay
            open={overlay === "menu"}
            onClose={close}
            onPickTab={pickTab}
            onOpenSizes={() => setOverlay("sizes")}
            onOpenHelp={() => setOverlay("help")}
          />

          <ProductSheet
            product={sheetProduct}
            onClose={() => setSheetProduct(null)}
            onAdded={showToast}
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
    </CartProvider>
  );
}
