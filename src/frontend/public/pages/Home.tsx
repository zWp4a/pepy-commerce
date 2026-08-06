import { useEffect, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { fetchProducts } from "../../lib/api-client";
import type { Product, ProductCategory } from "../../lib/types";
import { CartProvider } from "../../lib/cart-context";
import { SmoothScrollProvider } from "../../lib/SmoothScrollProvider";
import { ScrollProgress } from "../components/ScrollProgress";
import { AnnouncementBar } from "../components/AnnouncementBar";
import { Header } from "../components/Header";
import { Hero } from "../components/Hero";
import { FeaturedCollections } from "../components/FeaturedCollections";
import { Catalog } from "../components/Catalog";
import { FeaturedProducts } from "../components/FeaturedProducts";
import { EditorialBanner } from "../components/EditorialBanner";
import { ProductGridSkeleton } from "../components/ProductCardSkeleton";
import { BrandSection } from "../components/BrandSection";
import { FeatureIcons } from "../components/FeatureIcons";
import { EditorialGallery } from "../components/EditorialGallery";
import { WhatsappCta } from "../components/WhatsappCta";
import { InstagramSection } from "../components/InstagramSection";
import { FAQ } from "../components/FAQ";
import { Footer } from "../components/Footer";
import { CartButton } from "../components/CartButton";
import { OrderPanel } from "../components/OrderPanel";
import { SizeGuideModal } from "../components/SizeGuideModal";
import { BackToTop } from "../components/BackToTop";

export default function Home() {
  const [products, setProducts] = useState<Product[]>([]);
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [cartOpen, setCartOpen] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<"todo" | ProductCategory>("todo");

  useEffect(() => {
    fetchProducts()
      .then((data) => {
        setProducts(data);
        setStatus("ok");
      })
      .catch(() => setStatus("error"));
  }, []);

  const handleSelectCategory = (category: ProductCategory) => {
    setCategoryFilter(category);
    document.getElementById("catalogo")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <CartProvider>
      <SmoothScrollProvider>
        <ScrollProgress />
        <div className="min-h-screen bg-cream">
          <AnnouncementBar />
          <Header onCartClick={() => setCartOpen(true)} />
          <Hero />
          {status === "loading" && <ProductGridSkeleton />}
          {status === "error" && (
            <p className="mx-auto max-w-6xl px-4 py-16 text-red-600 sm:px-6">
              No pudimos cargar el catálogo. Probá de nuevo en unos minutos.
            </p>
          )}
          {status === "ok" && (
            <>
              <FeaturedCollections products={products} onSelectCategory={handleSelectCategory} />
              <Catalog products={products} activeTab={categoryFilter} onTabChange={setCategoryFilter} />
              <FeaturedProducts products={products} />
            </>
          )}
          <EditorialBanner />
          <BrandSection />
          <FeatureIcons onOpenSizeGuide={() => setSizeGuideOpen(true)} />
          <EditorialGallery />
          <WhatsappCta />
          <InstagramSection />
          <FAQ />
          <Footer onOpenSizeGuide={() => setSizeGuideOpen(true)} />
          <CartButton onClick={() => setCartOpen(true)} />
          <BackToTop />
          <AnimatePresence>
            {cartOpen && <OrderPanel onClose={() => setCartOpen(false)} />}
          </AnimatePresence>
          <AnimatePresence>
            {sizeGuideOpen && <SizeGuideModal onClose={() => setSizeGuideOpen(false)} />}
          </AnimatePresence>
        </div>
      </SmoothScrollProvider>
    </CartProvider>
  );
}
