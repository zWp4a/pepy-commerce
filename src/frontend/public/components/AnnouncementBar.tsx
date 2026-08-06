import { motion } from "framer-motion";

const MESSAGE = "Aceptamos transferencia o efectivo";
const REPEAT_COUNT = 6;

export function AnnouncementBar() {
  const items = Array.from({ length: REPEAT_COUNT * 2 });

  return (
    <div className="overflow-hidden border-b border-ink/5 bg-transparent py-2">
      <motion.div
        className="flex w-max items-center whitespace-nowrap"
        animate={{ x: ["0%", "-50%"] }}
        transition={{ duration: 24, ease: "linear", repeat: Infinity }}
      >
        {items.map((_, i) => (
          <span
            key={i}
            className="flex items-center gap-3 px-4 text-xs font-medium tracking-[0.2em] text-ink uppercase"
          >
            {MESSAGE}
            <span aria-hidden className="text-pepy/40">
              ✦
            </span>
          </span>
        ))}
      </motion.div>
    </div>
  );
}
