import { useCallback, useEffect, useRef, useState } from "react";
import { fetchProducts } from "../../lib/api-client";
import type { Product } from "../../lib/types";
import { CartProvider } from "../../lib/cart-context";
import { SmoothScrollProvider } from "../../lib/SmoothScrollProvider";
import { Header } from "../components/Header";
import { Hero } from "../components/Hero";
import { Selection } from "../components/Selection";
import { ServicesStrip } from "../components/ServicesStrip";
import { Footer } from "../components/Footer";
import { MenuPanel } from "../components/MenuPanel";
import { OrderPanel } from "../components/OrderPanel";
import { SizeGuideModal } from "../components/SizeGuideModal";
import { FaqModal } from "../components/FaqModal";
import { Toast } from "../components/Toast";

type Overlay = "menu" | "cart" | "sizes" | "faq" | null;

export default function Home() {
  const [products, setProducts] = useState<Product[]>([]);
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [overlay, setOverlay] = useState<Overlay>(null);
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

  return (
    <CartProvider>
      <SmoothScrollProvider>
        <div className="pepy">
          <Header onMenuClick={() => setOverlay("menu")} onCartClick={() => setOverlay("cart")} />

          <main>
            <Hero />

            {status === "loading" && (
              <section className="selection" id="seleccion">
                <div className="pepy-wrap">
                  <h2 className="section-title">Descubrir la selección</h2>
                  <p className="copy" style={{ textAlign: "center", marginTop: "28px" }}>
                    Cargando el catálogo…
                  </p>
                </div>
              </section>
            )}

            {status === "error" && (
              <section className="selection" id="seleccion">
                <div className="pepy-wrap">
                  <h2 className="section-title">Descubrir la selección</h2>
                  <p className="copy" style={{ textAlign: "center", marginTop: "28px" }}>
                    No pudimos cargar el catálogo. Probá de nuevo en unos minutos.
                  </p>
                </div>
              </section>
            )}

            {status === "ok" && (
              <Selection products={products} onAdded={showToast} onOpenSizes={() => setOverlay("sizes")} />
            )}

            <ServicesStrip />
          </main>

          <Footer onOpenSizes={() => setOverlay("sizes")} onOpenFaq={() => setOverlay("faq")} />

          <MenuPanel
            open={overlay === "menu"}
            onClose={close}
            onOpenSizes={() => setOverlay("sizes")}
            onOpenFaq={() => setOverlay("faq")}
          />
          <OrderPanel open={overlay === "cart"} onClose={close} />
          <SizeGuideModal open={overlay === "sizes"} onClose={close} />
          <FaqModal open={overlay === "faq"} onClose={close} />

          <Toast message={toast} />
        </div>
      </SmoothScrollProvider>
    </CartProvider>
  );
}
