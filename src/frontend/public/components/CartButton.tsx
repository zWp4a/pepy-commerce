import { AnimatePresence, motion } from "framer-motion";
import { useCart } from "../../lib/cart-context";
import { EASE_PREMIUM } from "../../lib/motion";

export function CartButton({ onClick }: { onClick: () => void }) {
  const { count } = useCart();

  return (
    <AnimatePresence>
      {count > 0 && (
        <motion.button
          type="button"
          onClick={onClick}
          initial={{ opacity: 0, y: 20, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.9 }}
          whileHover={{ y: -3, scale: 1.03 }}
          whileTap={{ scale: 0.95 }}
          transition={{ duration: 0.3, ease: EASE_PREMIUM }}
          className="fixed right-4 bottom-4 z-40 flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-medium text-white shadow-lg sm:right-6 sm:bottom-6"
        >
          <span aria-hidden>🛍</span>
          Mi pedido
          <motion.span
            key={count}
            initial={{ scale: 1.4 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.3, ease: EASE_PREMIUM }}
            className="flex h-5 w-5 items-center justify-center rounded-full bg-pepy text-xs"
          >
            {count}
          </motion.span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
