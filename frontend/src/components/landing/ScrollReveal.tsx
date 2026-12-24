import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import { type ReactNode, useRef } from 'react';

/**
 * EduFlow Tactile Spring Physics
 * Snappy, playful, game-tile feel matching EduFlow's Daylight Adventure UI.
 */
export const EDUFLOW_SPRING = {
  type: 'spring' as const,
  stiffness: 270,
  damping: 24,
  mass: 0.85,
};

export const EDUFLOW_VIEWPORT = {
  once: true,
  amount: 0.14,
} as const;

interface ScrollRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  x?: number;
  scale?: number;
}

/**
 * Tactile spring scroll-reveal wrapper for sections, headings, and feature frames.
 * Automatically disables motion when the user prefers reduced motion.
 */
export function ScrollReveal({
  children,
  className,
  delay = 0,
  y = 26,
  x = 0,
  scale = 0.97,
}: ScrollRevealProps) {
  const prefersReducedMotion = useReducedMotion();
  const canObserve = typeof IntersectionObserver !== 'undefined';

  if (prefersReducedMotion || !canObserve) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y, x, scale }}
      whileInView={{ opacity: 1, y: 0, x: 0, scale: 1 }}
      viewport={EDUFLOW_VIEWPORT}
      transition={{ ...EDUFLOW_SPRING, delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface StaggerGroupProps {
  children: ReactNode;
  className?: string;
  staggerDelay?: number;
  delayChildren?: number;
}

/**
 * Cascades child StaggerItem elements like tactile game tiles snapping into place.
 */
export function StaggerGroup({
  children,
  className,
  staggerDelay = 0.075,
  delayChildren = 0.04,
}: StaggerGroupProps) {
  const prefersReducedMotion = useReducedMotion();
  const canObserve = typeof IntersectionObserver !== 'undefined';

  if (prefersReducedMotion || !canObserve) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={EDUFLOW_VIEWPORT}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: staggerDelay,
            delayChildren,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface StaggerItemProps {
  children: ReactNode;
  className?: string;
  y?: number;
}

export function StaggerItem({ children, className, y = 24 }: StaggerItemProps) {
  const prefersReducedMotion = useReducedMotion();
  const canObserve = typeof IntersectionObserver !== 'undefined';

  if (prefersReducedMotion || !canObserve) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y, scale: 0.96 },
        visible: {
          opacity: 1,
          y: 0,
          scale: 1,
          transition: EDUFLOW_SPRING,
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface ScrollParallaxProps {
  children: ReactNode;
  className?: string;
  offset?: number;
}

/**
 * Smooth scroll-linked vertical parallax float for illustrated preview cards and accent layers.
 */
export function ScrollParallax({ children, className, offset = 28 }: ScrollParallaxProps) {
  const prefersReducedMotion = useReducedMotion();
  const ref = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 160,
    damping: 26,
    restDelta: 0.001,
  });
  const y = useTransform(smoothProgress, [0, 1], [offset, -offset]);

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div ref={ref} className={className}>
      <motion.div style={{ y }}>{children}</motion.div>
    </div>
  );
}

interface ScrollProgressBarProps {
  isProfessor: boolean;
  visible: boolean;
}

/**
 * Slim XP-style scroll progress bar docked to the bottom edge of the sticky header.
 */
export function ScrollProgressBar({ isProfessor, visible }: ScrollProgressBarProps) {
  const prefersReducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 200,
    damping: 30,
    restDelta: 0.001,
  });

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 bottom-0 h-[3px] overflow-hidden bg-slate-200/40 transition-opacity duration-300 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <motion.div
        style={{ scaleX: prefersReducedMotion ? scrollYProgress : scaleX }}
        className={`h-full w-full origin-left rounded-r-full bg-gradient-to-r ${
          isProfessor
            ? 'from-indigo-500 via-violet-500 to-fuchsia-500'
            : 'from-[#58CC02] via-[#1CB0F6] to-[#FFC800]'
        }`}
      />
    </div>
  );
}
