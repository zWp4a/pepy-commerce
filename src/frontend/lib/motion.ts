import type { Transition, TargetAndTransition } from "framer-motion";

export const EASE_PREMIUM: Transition["ease"] = [0.22, 1, 0.36, 1];

export type RevealVariants = {
  hidden: TargetAndTransition;
  visible: TargetAndTransition;
};

export const fadeUp: RevealVariants = {
  hidden: { opacity: 0, y: 28 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE_PREMIUM } },
};

export const fadeLeft: RevealVariants = {
  hidden: { opacity: 0, x: -32 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.7, ease: EASE_PREMIUM } },
};

export const fadeRight: RevealVariants = {
  hidden: { opacity: 0, x: 32 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.7, ease: EASE_PREMIUM } },
};

export const zoomIn: RevealVariants = {
  hidden: { opacity: 0, scale: 0.94 },
  visible: { opacity: 1, scale: 1, transition: { duration: 0.7, ease: EASE_PREMIUM } },
};

export function staggerContainer(staggerChildren = 0.08, delayChildren = 0): RevealVariants {
  return {
    hidden: {},
    visible: { transition: { staggerChildren, delayChildren } },
  };
}

// Shared hover/tap micro-interaction props for buttons.
export const buttonTap = {
  whileHover: { y: -2, scale: 1.03 },
  whileTap: { scale: 0.97 },
  transition: { duration: 0.25, ease: EASE_PREMIUM },
};

// Shared hover props for cards (image zoom is applied separately on the <img>).
export const cardHover = {
  whileHover: { y: -4 },
  transition: { duration: 0.3, ease: EASE_PREMIUM },
};
