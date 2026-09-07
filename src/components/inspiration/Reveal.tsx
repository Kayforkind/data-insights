"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";

/**
 * The room reveal — the site's standard scroll entrance (Phase 0 of the
 * visual plan). One duration token (--dur-room, 560ms), the enter easing
 * token, and the 40ms stagger step, all read from the one clock in
 * globals.css. Under prefers-reduced-motion the element appears in place
 * with no travel.
 */
export function Reveal({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduceMotion ? false : { opacity: 0, y: 22 }}
      whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-48px" }}
      transition={{
        duration: 0.56, // --dur-room
        delay, // multiples of the 40ms stagger step
        ease: [0.22, 1, 0.36, 1], // --ease-enter
      }}
    >
      {children}
    </motion.div>
  );
}
