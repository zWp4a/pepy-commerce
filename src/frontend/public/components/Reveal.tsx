import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { fadeUp, type RevealVariants } from "../../lib/motion";

export function Reveal({
  children,
  variants = fadeUp,
  delay = 0,
  className,
  as = "div",
}: {
  children: ReactNode;
  variants?: RevealVariants;
  delay?: number;
  className?: string;
  as?: "div" | "span";
}) {
  const Component = as === "span" ? motion.span : motion.div;

  // Variant-level transitions take precedence over a top-level `transition`
  // prop in Framer Motion, so the delay has to be merged into the variant
  // itself rather than passed alongside it.
  const delayedVariants: RevealVariants = delay
    ? { hidden: variants.hidden, visible: { ...variants.visible, transition: { ...variants.visible.transition, delay } } }
    : variants;

  return (
    <Component
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-80px" }}
      variants={delayedVariants}
    >
      {children}
    </Component>
  );
}
