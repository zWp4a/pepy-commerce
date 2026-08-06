import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { whatsappLink } from "../../lib/whatsapp";
import { useCart } from "../../lib/cart-context";
import { EASE_PREMIUM } from "../../lib/motion";

const NAV_LINKS = [
  { href: "#catalogo", label: "Catálogo" },
  { href: "#esencia", label: "Nosotras" },
  { href: "#contacto", label: "Contacto" },
];

function BagIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M6 8h12l-1 12H7L6 8Z" strokeLinejoin="round" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      {open ? (
        <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
      ) : (
        <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
      )}
    </svg>
  );
}

function NavLink({ href, label, onClick }: { href: string; label: string; onClick?: () => void }) {
  return (
    <a
      href={href}
      onClick={onClick}
      className="group relative font-medium tracking-wide text-ink transition-colors hover:text-pepy"
    >
      {label}
      <span className="absolute -bottom-1 left-0 h-0.5 w-0 rounded-full bg-pepy transition-all duration-300 group-hover:w-full" />
    </a>
  );
}

// Desktop-only nav with a single indicator that glides between links on
// hover (Framer Motion's layoutId handles the shared-element animation).
function DesktopNav() {
  const [hovered, setHovered] = useState(NAV_LINKS[0]!.href);

  return (
    <nav
      className="relative hidden items-center gap-9 text-[18px] sm:flex"
      onMouseLeave={() => setHovered(NAV_LINKS[0]!.href)}
    >
      {NAV_LINKS.map((link) => (
        <a
          key={link.href}
          href={link.href}
          onMouseEnter={() => setHovered(link.href)}
          className="relative pb-2 font-medium tracking-wide text-ink/60 transition-colors hover:text-ink"
        >
          {link.label}
          {hovered === link.href && (
            <motion.span
              layoutId="nav-indicator"
              className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-pepy"
              transition={{ duration: 0.3, ease: EASE_PREMIUM }}
            />
          )}
        </a>
      ))}
    </nav>
  );
}

export function Header({ onCartClick }: { onCartClick: () => void }) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { count } = useCart();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const whatsappHref = whatsappLink("Hola, vi la web de Pepy y quiero hacer una consulta.");

  return (
    <>
      <header
        className={`sticky top-0 z-40 border-b transition-all duration-500 ${
          scrolled
            ? "border-ink/5 bg-cream/85 py-2 shadow-[0_1px_24px_rgba(36,36,79,0.08)] backdrop-blur-md"
            : "border-transparent bg-cream py-4"
        }`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6">
          <motion.a
            href="/"
            whileHover={{ scale: 1.04 }}
            transition={{ duration: 0.25, ease: EASE_PREMIUM }}
            className="font-serif text-4xl tracking-wide text-ink sm:text-5xl"
          >
            Pepy
          </motion.a>

          <DesktopNav />

          <div className="flex items-center gap-2 sm:gap-3">
            <motion.a
              href={whatsappHref}
              target="_blank"
              rel="noreferrer"
              whileHover={{ y: -2, scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              transition={{ duration: 0.25, ease: EASE_PREMIUM }}
              className="hidden rounded-full bg-ink px-5 py-2 text-sm font-medium text-white sm:inline-block"
            >
              WhatsApp
            </motion.a>

            <motion.button
              type="button"
              onClick={onCartClick}
              whileHover={{ y: -2, scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              transition={{ duration: 0.25, ease: EASE_PREMIUM }}
              className="relative flex h-9 w-9 items-center justify-center rounded-full text-ink hover:bg-ink/5"
              aria-label="Ver mi pedido"
            >
              <BagIcon />
              {count > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-ink text-[10px] text-white">
                  {count}
                </span>
              )}
            </motion.button>

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-full text-ink hover:bg-ink/5 sm:hidden"
              aria-label="Abrir menú"
            >
              <MenuIcon open={false} />
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {menuOpen && (
          <>
            <motion.div
              className="fixed inset-0 z-50 bg-ink/40"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              onClick={() => setMenuOpen(false)}
            />
            <motion.div
              className="fixed inset-y-0 right-0 z-50 flex w-full max-w-xs flex-col bg-cream p-6 shadow-2xl"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.4, ease: EASE_PREMIUM }}
            >
              <div className="flex items-center justify-between">
                <span className="font-serif text-xl text-ink">Pepy</span>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-ink hover:bg-ink/5"
                  aria-label="Cerrar menú"
                >
                  <MenuIcon open />
                </button>
              </div>

              <nav className="mt-10 flex flex-col gap-6 text-lg">
                {NAV_LINKS.map((link) => (
                  <NavLink key={link.href} {...link} onClick={() => setMenuOpen(false)} />
                ))}
              </nav>

              <a
                href={whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="mt-auto rounded-full bg-ink px-6 py-3 text-center text-sm font-medium text-white"
              >
                Comprar por WhatsApp
              </a>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
