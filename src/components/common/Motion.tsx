'use client';

import React, { useEffect, useRef, useState } from 'react';
import { animate, motion, useInView, useReducedMotion, AnimatePresence } from 'motion/react';

export const SPRING = { type: 'spring', stiffness: 420, damping: 32, mass: 0.8 } as const;
export const EASE_OUT = [0.16, 1, 0.3, 1] as const;

/** Number that counts up when it scrolls into view (dashboards & stats). */
export const CountUp: React.FC<{ value: number; duration?: number; prefix?: string; suffix?: string; className?: string }> = ({
  value,
  duration = 1.1,
  prefix = '',
  suffix = '',
  className
}) => {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-20px' });
  const reduce = useReducedMotion();
  const [display, setDisplay] = useState(reduce ? value : 0);

  useEffect(() => {
    if (!inView) return;
    if (reduce) {
      setDisplay(value);
      return;
    }
    const controls = animate(0, value, {
      duration,
      ease: EASE_OUT,
      onUpdate: v => setDisplay(Math.round(v))
    });
    return () => controls.stop();
  }, [inView, value, duration, reduce]);

  return (
    <span ref={ref} className={className}>
      {prefix}
      {display.toLocaleString('en-IN')}
      {suffix}
    </span>
  );
};

/** Wraps a list so items spring in with a stagger, and re-flow when the list changes (filters). */
export const AnimatedList: React.FC<{
  children: React.ReactNode;
  className?: string;
  as?: 'div' | 'ul';
}> = ({ children, className, as = 'div' }) => {
  const Comp = as === 'ul' ? motion.ul : motion.div;
  return (
    <Comp layout className={className}>
      <AnimatePresence mode="popLayout" initial={true}>
        {children}
      </AnimatePresence>
    </Comp>
  );
};

/** A single item inside AnimatedList. `index` controls the entrance stagger. */
export const AnimatedItem: React.FC<{
  children: React.ReactNode;
  index?: number;
  className?: string;
  as?: 'div' | 'li';
}> = ({ children, index = 0, className, as = 'div' }) => {
  const reduce = useReducedMotion();
  const Comp = as === 'li' ? motion.li : motion.div;
  return (
    <Comp
      layout={!reduce}
      initial={reduce ? false : { opacity: 0, y: 22, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduce ? undefined : { opacity: 0, scale: 0.95, transition: { duration: 0.15 } }}
      transition={{ ...SPRING, delay: reduce ? 0 : Math.min(index, 10) * 0.045 }}
      className={className}
    >
      {children}
    </Comp>
  );
};

/** Content area that slides when the active tab changes (dashboards). */
export const TabPanel: React.FC<{ tabKey: string; children: React.ReactNode; className?: string }> = ({
  tabKey,
  children,
  className
}) => {
  const reduce = useReducedMotion();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={tabKey}
        initial={reduce ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reduce ? undefined : { opacity: 0, y: -8, transition: { duration: 0.12 } }}
        transition={{ duration: 0.32, ease: EASE_OUT }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
};

/** Modal panel: slides up from the bottom on phones, springs in on larger screens. */
export const ModalPanel: React.FC<React.ComponentProps<typeof motion.div>> = ({ children, ...rest }) => {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 60, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={SPRING}
      {...rest}
    >
      {children}
    </motion.div>
  );
};

/** Celebration burst (application sent, payment done). Purely decorative. */
export const SuccessBurst: React.FC<{ show: boolean }> = ({ show }) => {
  const reduce = useReducedMotion();
  const colors = ['#e3a92a', '#b81f5a', '#0e6b6b', '#ecc152', '#e2568c'];
  if (!show || reduce) return null;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {Array.from({ length: 22 }).map((_, i) => {
        const angle = (i / 22) * Math.PI * 2;
        const dist = 90 + (i % 4) * 28;
        return (
          <motion.span
            key={i}
            initial={{ x: 0, y: 0, opacity: 1, scale: 1, rotate: 0 }}
            animate={{
              x: Math.cos(angle) * dist,
              y: Math.sin(angle) * dist - 20,
              opacity: 0,
              scale: 0.6,
              rotate: i * 40
            }}
            transition={{ duration: 0.9, ease: EASE_OUT }}
            className="absolute left-1/2 top-1/2 w-2.5 h-1.5 rounded-sm"
            style={{ backgroundColor: colors[i % colors.length] }}
          />
        );
      })}
    </div>
  );
};

/** Animated check mark that draws itself. */
export const DrawCheck: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => {
  const reduce = useReducedMotion();
  return (
    <svg viewBox="0 0 52 52" className={className} aria-hidden="true">
      <motion.circle
        cx="26"
        cy="26"
        r="24"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        initial={reduce ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.5, ease: EASE_OUT }}
      />
      <motion.path
        d="M15 27 l7 7 l15 -16"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={reduce ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.35, delay: 0.4, ease: EASE_OUT }}
      />
    </svg>
  );
};
