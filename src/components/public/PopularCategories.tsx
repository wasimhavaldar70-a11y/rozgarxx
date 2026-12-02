'use client';

import { tx, txf } from '../../i18n/tx';
import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Laptop,
  Factory,
  Calculator,
  TrendingUp,
  Landmark,
  HeartPulse,
  GraduationCap,
  UtensilsCrossed,
  ShoppingBag,
  Briefcase,
  Truck,
  Headphones,
  ArrowRight,
  ArrowUpRight
} from 'lucide-react';
import { JOB_CATEGORIES } from '../../data/categories';
import { useLanguage } from '../../context/LanguageContext';
import { Job } from '../../types';

interface PopularCategoriesProps {
  onSelectCategory: (categoryName: string) => void;
  jobs?: Job[];
}

const ICON_MAP: Record<string, React.ElementType> = {
  Laptop,
  Factory,
  Calculator,
  TrendingUp,
  Landmark,
  HeartPulse,
  GraduationCap,
  UtensilsCrossed,
  ShoppingBag,
  Briefcase,
  Truck,
  Headphones
};

/** Each field gets its own pair of glow colours in the preview panel. */
const ACCENTS: [string, string][] = [
  ['#1f5eff', '#22d3ee'],
  ['#f97316', '#facc15'],
  ['#10b981', '#1f5eff'],
  ['#ec4899', '#f97316'],
  ['#a855f7', '#1f5eff'],
  ['#ef4444', '#ec4899'],
  ['#facc15', '#10b981'],
  ['#f97316', '#ef4444'],
  ['#ec4899', '#a855f7'],
  ['#22d3ee', '#a855f7'],
  ['#facc15', '#f97316'],
  ['#10b981', '#22d3ee']
];

export const PopularCategories: React.FC<PopularCategoriesProps> = ({ onSelectCategory, jobs = [] }) => {
  const { language } = useLanguage();
  const [activeIndex, setActiveIndex] = useState(0);

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const job of jobs) {
      const key = (job.category || '').toLowerCase();
      map[key] = (map[key] || 0) + 1;
    }
    return map;
  }, [jobs]);

  const totalJobs = jobs.length;
  const active = JOB_CATEGORIES[activeIndex] ?? JOB_CATEGORIES[0];
  const ActiveIcon = ICON_MAP[active.iconName] || Briefcase;
  const [glowA, glowB] = ACCENTS[activeIndex % ACCENTS.length];
  const activeCount = counts[active.name.toLowerCase()] || 0;
  const primaryName = (c: typeof active) => (language === 'en' ? c.name : tx(c.name));
  const secondaryName = (c: typeof active) => (language === 'en' ? c.marathiName : c.name);

  return (
    <section className="py-14 sm:py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 sm:mb-10 gap-3">
          <div>
            <h2 className="text-3xl sm:text-[44px] font-light text-ink leading-tight tracking-tight">{tx("Find jobs by")}{' '}<span className="font-semibold">{tx("category")}</span>
            </h2>
            <p className="text-sm text-slate-500 mt-2 max-w-md">
              {totalJobs > 0
                ? txf(totalJobs === 1 ? '{n} open vacancy across {f} fields in Maharashtra. Pick a field to see it.' : '{n} open vacancies across {f} fields in Maharashtra. Pick a field to see them.', { n: totalJobs, f: JOB_CATEGORIES.length })
                : txf('{f} fields, from factory floors to bank counters. Pick one to see its jobs.', { f: JOB_CATEGORIES.length })}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectCategory('All')}
            className="self-start sm:self-auto min-h-[44px] px-5 inline-flex items-center gap-1.5 text-sm font-medium text-ink rounded-full border border-slate-300 hover:border-ink whitespace-nowrap cursor-pointer transition-colors"
          >
            <span>{tx("All categories")}</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 lg:gap-10 items-start">
          {/* Index of fields */}
          <ul className="lg:col-span-7 min-w-0 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 sm:gap-x-6 border-t border-line" role="list">
            {JOB_CATEGORIES.map((cat, i) => {
              const Icon = ICON_MAP[cat.iconName] || Briefcase;
              const count = counts[cat.name.toLowerCase()] || 0;
              const isActive = i === activeIndex;
              return (
                <li key={cat.id} className="border-b border-line min-w-0">
                  <button
                    type="button"
                    onClick={() => onSelectCategory(cat.name)}
                    onMouseEnter={() => setActiveIndex(i)}
                    onFocus={() => setActiveIndex(i)}
                    className="group relative w-full flex items-center gap-4 py-3.5 sm:py-4 pl-3 pr-2 text-left cursor-pointer"
                  >
                    {isActive && (
                      <motion.span
                        layoutId="category-active-bar"
                        className="hidden lg:block absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-gradient-hero"
                        transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                      />
                    )}
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                        isActive ? 'lg:bg-ink lg:text-white bg-paper text-ink' : 'bg-paper text-ink group-hover:bg-ink group-hover:text-white'
                      }`}
                    >
                      <Icon className="w-[18px] h-[18px]" />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span
                        className={`block text-[15px] lg:text-lg leading-snug lg:truncate transition-all ${
                          isActive ? 'lg:font-semibold lg:translate-x-1 text-ink font-medium' : 'text-ink font-medium group-hover:translate-x-1'
                        }`}
                      >
                        {primaryName(cat)}
                      </span>
                      <span className="block lg:hidden text-xs text-slate-400 truncate">{cat.subcategories.slice(0, 3).join(', ')}</span>
                    </span>
                    <span
                      className={`shrink-0 text-xs font-medium px-2.5 py-1 rounded-full ${
                        count > 0 ? 'bg-emerald-50 text-emerald-700' : 'hidden sm:inline text-slate-400'
                      }`}
                    >
                      {count > 0 ? txf(count === 1 ? '{n} job' : '{n} jobs', { n: count }) : tx("Browse")}
                    </span>
                    <ArrowUpRight
                      className={`w-4 h-4 shrink-0 transition-all ${
                        isActive ? 'lg:text-ink lg:rotate-45 text-slate-300' : 'text-slate-300 group-hover:text-ink group-hover:rotate-45'
                      }`}
                    />
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Live preview of the field under the pointer (desktop) */}
          <div className="hidden lg:block lg:col-span-5 lg:sticky lg:top-24">
            <div className="relative overflow-hidden rounded-[28px] bg-ink text-white p-8 min-h-[520px] flex flex-col">
              <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
                <motion.div
                  className="hero-mesh w-[340px] h-[340px] -top-24 -right-20"
                  animate={{ backgroundColor: glowA }}
                  transition={{ duration: 0.6 }}
                />
                <motion.div
                  className="hero-mesh w-[280px] h-[280px] -bottom-28 -left-16 opacity-70"
                  animate={{ backgroundColor: glowB }}
                  transition={{ duration: 0.6 }}
                />
                <div
                  className="absolute inset-0 opacity-[0.1]"
                  style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,0.7) 1px, transparent 1px)', backgroundSize: '22px 22px' }}
                />
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={active.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.25, ease: 'easeOut' }}
                  className="relative flex-1 flex flex-col"
                >
                  <div className="flex items-start justify-between gap-4">
                    <span className="w-16 h-16 rounded-2xl bg-white/10 backdrop-blur border border-white/15 flex items-center justify-center">
                      <ActiveIcon className="w-7 h-7" />
                    </span>
                    {activeCount > 0 && (
                      <span className="text-right">
                        <span className="block text-5xl font-semibold leading-none tabular-nums">{activeCount}</span>
                        <span className="block mt-1 text-xs text-white/60">{activeCount === 1 ? tx("open job") : tx("open jobs")}</span>
                      </span>
                    )}
                  </div>

                  <h3 className="mt-8 text-[28px] font-semibold leading-tight">{primaryName(active)}</h3>
                  <p className="mt-1 text-sm text-white/55">{secondaryName(active)}</p>
                  <p className="mt-4 text-sm text-white/75 leading-relaxed max-w-sm">{tx(active.description)}</p>

                  <p className="mt-6 text-xs text-white/50">{tx("Popular roles")}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {active.subcategories.slice(0, 6).map(sub => (
                      <span key={sub} className="px-3 py-1.5 rounded-full bg-white/10 border border-white/10 text-xs">
                        {sub}
                      </span>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectCategory(active.name)}
                    className="mt-auto pt-0 self-start inline-flex items-center gap-2 min-h-[48px] px-6 rounded-full bg-white text-ink text-sm font-semibold hover:bg-white/90 transition-colors cursor-pointer"
                  >
                    {activeCount > 0 ? txf(activeCount === 1 ? 'See {n} job' : 'See {n} jobs', { n: activeCount }) : tx("Browse this field")}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
