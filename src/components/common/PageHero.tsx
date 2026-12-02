'use client';

import React from 'react';
import { motion } from 'motion/react';

interface PageHeroProps {
  /** Light-weight part of the heading, e.g. "Find your next" */
  title: string;
  /** Emphasised part, shown bold with the brand gradient, e.g. "job" */
  highlight?: string;
  subtitle?: string;
  /** Small label above the heading (icon + text) */
  eyebrow?: React.ReactNode;
  /** Extra bottom padding when content overlaps the band (e.g. a search bar) */
  overlap?: boolean;
  children?: React.ReactNode;
}

/**
 * Shared dark header band used by the inner pages so every page opens with
 * the same type style as the home page: light heading + bold gradient word.
 */
export const PageHero: React.FC<PageHeroProps> = ({ title, highlight, subtitle, eyebrow, overlap = false, children }) => (
  <div className={`relative overflow-hidden isolate bg-ink pt-10 sm:pt-14 ${overlap ? 'pb-16 sm:pb-20' : 'pb-10 sm:pb-14'}`}>
    <div aria-hidden="true" className="absolute inset-0 -z-10 pointer-events-none">
      <div className="hero-mesh animate-blob-a w-[380px] h-[380px] -top-48 right-[8%] bg-[#1f5eff] opacity-45" />
      <div className="hero-mesh animate-blob-b w-[320px] h-[320px] -bottom-52 right-[38%] bg-[#a855f7] opacity-35" />
      <div className="hero-mesh animate-blob-a w-[260px] h-[260px] -top-32 -left-24 bg-[#ec4899] opacity-25" style={{ animationDelay: '-8s' }} />
      <div
        className="absolute inset-0 opacity-[0.08]"
        style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,0.7) 1px, transparent 1px)', backgroundSize: '22px 22px' }}
      />
    </div>
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      {eyebrow && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/10 text-white/80 text-xs font-medium mb-4"
        >
          {eyebrow}
        </motion.div>
      )}
      <motion.h1
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: 'easeOut', delay: 0.05 }}
        className="text-3xl sm:text-5xl font-light text-white tracking-tight leading-[1.1]"
      >
        {title}
        {highlight && (
          <>
            {' '}
            <span className="font-semibold text-gradient-hero">{highlight}</span>
          </>
        )}
      </motion.h1>
      {subtitle && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.45, delay: 0.2 }}
          className="mt-3 text-sm sm:text-base text-slate-400 max-w-2xl leading-relaxed"
        >
          {subtitle}
        </motion.p>
      )}
      {children}
    </div>
  </div>
);
