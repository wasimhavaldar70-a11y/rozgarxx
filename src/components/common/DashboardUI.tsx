'use client';

import { tx } from '../../i18n/tx';
import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { LogOut } from 'lucide-react';
import { CountUp } from './Motion';

/* --------------------------------------------------------------------------
   Shared dashboard building blocks (candidate & employer workspaces)
   -------------------------------------------------------------------------- */

/** Gradient welcome banner shown at the top of each dashboard. */
export const DashboardHero: React.FC<{
  avatar: React.ReactNode;
  eyebrow?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  badges?: React.ReactNode;
  aside?: React.ReactNode;
}> = ({ avatar, eyebrow, title, subtitle, badges, aside }) => {
  const reduce = useReducedMotion();
  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="relative overflow-hidden isolate rounded-[28px] bg-ink text-white p-5 sm:p-8 mb-6"
    >
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <div className="hero-mesh animate-blob-a w-[380px] h-[380px] -top-40 -right-20 bg-[#1f5eff]" />
        <div className="hero-mesh animate-blob-b w-[300px] h-[300px] -bottom-40 right-[25%] bg-[#a855f7]" />
        <div className="hero-mesh animate-blob-a w-[260px] h-[260px] top-0 right-[45%] bg-[#ec4899] opacity-40" style={{ animationDelay: '-7s' }} />
        <div
          className="absolute inset-0 opacity-[0.12]"
          style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,0.6) 1px, transparent 1px)', backgroundSize: '20px 20px' }}
        />
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4 min-w-0">
          <div className="p-[3px] rounded-full bg-gradient-hero shrink-0">
            <div className="rounded-full bg-ink p-[3px]">{avatar}</div>
          </div>
          <div className="min-w-0">
            {eyebrow && <p className="text-sm text-slate-300">{eyebrow}</p>}
            <h1 className="text-2xl sm:text-[32px] font-light leading-tight tracking-tight break-words">{title}</h1>
            {subtitle && <div className="mt-1 text-sm text-slate-300 flex items-center gap-1.5 min-w-0">{subtitle}</div>}
            {badges && <div className="mt-3 flex flex-wrap gap-2">{badges}</div>}
          </div>
        </div>
        {aside && <div className="shrink-0">{aside}</div>}
      </div>
    </motion.section>
  );
};

/** Small frosted pill used inside the hero. */
export const HeroBadge: React.FC<{ icon?: React.ReactNode; tone?: 'default' | 'good' | 'warn'; children: React.ReactNode }> = ({
  icon,
  tone = 'default',
  children
}) => {
  const tones = {
    default: 'bg-white/10 text-white border-white/15',
    good: 'bg-emerald-400/15 text-emerald-200 border-emerald-300/25',
    warn: 'bg-amber-400/15 text-amber-200 border-amber-300/25'
  };
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border backdrop-blur text-xs font-medium whitespace-nowrap ${tones[tone]}`}>
      {icon}
      {children}
    </span>
  );
};

/** Circular progress ring (profile completion etc). */
export const ProgressRing: React.FC<{ value: number; size?: number; label?: string; dark?: boolean }> = ({
  value,
  size = 88,
  label,
  dark = true
}) => {
  const reduce = useReducedMotion();
  const stroke = 8;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  const id = React.useId().replace(/:/g, '');
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={`ring-${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1f5eff" />
            <stop offset="55%" stopColor="#7c3aed" />
            <stop offset="100%" stopColor="#ec4899" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={dark ? 'rgba(255,255,255,0.12)' : '#e6eaf0'} strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#ring-${id})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={reduce ? false : { strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (c * pct) / 100 }}
          transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-lg font-semibold ${dark ? 'text-white' : 'text-ink'}`}>
          <CountUp value={pct} suffix="%" />
        </span>
        {label && <span className={`text-[10px] ${dark ? 'text-slate-300' : 'text-slate-500'}`}>{label}</span>}
      </span>
    </div>
  );
};

export interface DashLink {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Section heading this link sits under; links are shown in the order given. */
  group?: string;
  /** Small count or status shown on the right (e.g. "2", "15%"). */
  badge?: string | number;
  /** Badge needs attention (unread messages, new invitations). */
  badgeAlert?: boolean;
}

/** Desktop sidebar with an animated active pill. */
export const DashboardSidebar: React.FC<{
  links: DashLink[];
  activeTab: string;
  onSelect: (id: any) => void;
  onSignOut: () => void;
  title?: string;
  footer?: React.ReactNode;
}> = ({ links, activeTab, onSelect, onSignOut, title = 'Workspace', footer }) => (
  <aside className="hidden lg:block lg:col-span-1 h-fit sticky top-24">
    <nav aria-label={title} className="bg-white rounded-[24px] border border-line p-2.5">
      <p className="px-3 pt-2 pb-2 text-xs text-slate-400">{title}</p>
      <ul className="space-y-0.5">
        {links.map((link, i) => {
          const Icon = link.icon;
          const on = activeTab === link.id;
          const showGroup = link.group && link.group !== links[i - 1]?.group;
          return (
            <li key={link.id}>
              {showGroup && (
                <p className={`px-3 pb-1.5 text-[11px] font-medium text-slate-400 ${i === 0 ? 'pt-1' : 'pt-4'}`}>{link.group}</p>
              )}
              <button
                type="button"
                onClick={() => onSelect(link.id)}
                aria-current={on ? 'page' : undefined}
                className={`relative w-full flex items-center gap-3 px-3 min-h-[44px] rounded-2xl text-left text-sm cursor-pointer transition-colors ${
                  on ? 'text-white' : 'text-slate-600 hover:text-ink hover:bg-paper'
                }`}
              >
                {on && (
                  <motion.span
                    layoutId="dash-active-pill"
                    className="absolute inset-0 rounded-2xl bg-ink"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                <span
                  className={`relative w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    on ? 'bg-gradient-hero text-white' : 'bg-paper text-slate-500'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <span className="relative flex-1 min-w-0 truncate font-medium">{tx(link.label)}</span>
                {link.badge !== undefined && link.badge !== '' && (
                  <span
                    className={`relative shrink-0 min-w-[22px] h-[22px] px-1.5 rounded-full text-[11px] font-semibold tabular-nums flex items-center justify-center ${
                      link.badgeAlert
                        ? 'bg-gradient-hero text-white'
                        : on
                          ? 'bg-white/15 text-white'
                          : 'bg-paper text-slate-500'
                    }`}
                  >
                    {link.badge}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      {footer}
      <div className="mt-2 pt-2 border-t border-line">
        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center gap-3 px-3 min-h-[44px] rounded-2xl text-sm font-medium text-red-600 hover:bg-red-50 text-left cursor-pointer transition-colors"
        >
          <span className="w-8 h-8 rounded-xl bg-red-50 flex items-center justify-center">
            <LogOut className="w-4 h-4" />
          </span>{tx("Sign out")}</button>
      </div>
    </nav>
  </aside>
);

/** Stat tile with icon, counting number and a hint line. */
export const StatCard: React.FC<{
  label: string;
  value: number;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'blue' | 'amber' | 'emerald' | 'rose' | 'ink';
  index?: number;
  suffix?: string;
}> = ({ label, value, hint, icon: Icon, tone = 'blue', index = 0, suffix }) => {
  const reduce = useReducedMotion();
  const tones = {
    blue: 'bg-blue-50 text-blue-600',
    amber: 'bg-amber-50 text-amber-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    rose: 'bg-rose-50 text-rose-600',
    ink: 'bg-ink text-white'
  };
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 26, delay: index * 0.06 }}
      whileHover={{ y: -3 }}
      className="bg-white rounded-[22px] border border-line p-4 sm:p-5 hover:shadow-[0_18px_40px_-24px_rgba(15,23,42,0.4)] transition-shadow"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm text-slate-500">{label}</span>
        <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${tones[tone]}`}>
          <Icon className="w-4 h-4" />
        </span>
      </div>
      <p className="mt-2 text-3xl sm:text-4xl font-semibold text-ink leading-none">
        <CountUp value={value} suffix={suffix} />
      </p>
      {hint && <p className="mt-2 text-xs text-slate-400">{hint}</p>}
    </motion.div>
  );
};

/* --------------------------------------------------------------------------
   Hiring analytics (employer) — pure SVG/CSS, no extra chart library
   -------------------------------------------------------------------------- */
interface AnalyticsJob {
  id: string;
  title: string;
}
interface AnalyticsApp {
  jobId: string;
  status: string;
}

export const HiringAnalytics: React.FC<{ jobs: AnalyticsJob[]; applications: AnalyticsApp[] }> = ({ jobs, applications }) => {
  const reduce = useReducedMotion();

  const perJob = jobs
    .map(j => ({ id: j.id, title: j.title, count: applications.filter(a => a.jobId === j.id).length }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);
  const maxCount = Math.max(1, ...perJob.map(j => j.count));

  const stages = [
    { label: tx("Applied"), count: applications.length },
    { label: tx("Reviewed"), count: applications.filter(a => a.status !== 'Applied').length },
    { label: tx("Shortlisted"), count: applications.filter(a => ['Shortlisted', 'Interview Scheduled', 'Selected'].includes(a.status)).length },
    { label: tx("Interview"), count: applications.filter(a => ['Interview Scheduled', 'Selected'].includes(a.status)).length },
    { label: tx("Selected"), count: applications.filter(a => a.status === 'Selected').length }
  ];
  const top = Math.max(1, stages[0].count);
  const stageColors = ['#1f5eff', '#4f46e5', '#7c3aed', '#c026d3', '#ec4899'];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      {/* Applications per job */}
      <div className="bg-white rounded-[22px] border border-line p-5 sm:p-6">
        <h3 className="font-semibold text-ink">{tx("Applications per job")}</h3>
        <p className="text-xs text-slate-400 mt-0.5">{tx("Your vacancies with the most applicants")}</p>
        {perJob.length === 0 ? (
          <p className="mt-8 mb-4 text-sm text-slate-400 text-center">{tx("Post a job to see applicant numbers here.")}</p>
        ) : (
          <ul className="mt-5 space-y-3.5">
            {perJob.map((j, i) => (
              <li key={j.id}>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="truncate text-slate-700">{tx(j.title)}</span>
                  <span className="font-semibold text-ink tabular-nums">{j.count}</span>
                </div>
                <div className="mt-1.5 h-2.5 rounded-full bg-paper overflow-hidden">
                  <motion.div
                    className="h-full rounded-full bg-gradient-hero"
                    initial={reduce ? false : { width: 0 }}
                    whileInView={{ width: `${Math.max(4, (j.count / maxCount) * 100)}%` }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.8, delay: i * 0.08, ease: [0.16, 1, 0.3, 1] }}
                    style={reduce ? { width: `${Math.max(4, (j.count / maxCount) * 100)}%` } : undefined}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Hiring pipeline funnel */}
      <div className="bg-white rounded-[22px] border border-line p-5 sm:p-6">
        <h3 className="font-semibold text-ink">{tx("Hiring pipeline")}</h3>
        <p className="text-xs text-slate-400 mt-0.5">{tx("How applicants move from applying to being selected")}</p>
        <div className="mt-5 space-y-2">
          {stages.map((st, i) => {
            const pct = (st.count / top) * 100;
            const conv = i === 0 || stages[i - 1].count === 0 ? null : Math.round((st.count / stages[i - 1].count) * 100);
            return (
              <div key={st.label} className="flex items-center gap-3">
                <span className="w-20 shrink-0 text-xs text-slate-500">{tx(st.label)}</span>
                <div className="flex-1 h-9 rounded-xl bg-paper overflow-hidden flex">
                  <motion.div
                    className="h-full rounded-xl flex items-center px-3 text-white text-xs font-semibold"
                    style={{ backgroundColor: stageColors[i], ...(reduce ? { width: `${Math.max(st.count ? 12 : 0, pct)}%` } : {}) }}
                    initial={reduce ? false : { width: 0 }}
                    whileInView={{ width: `${Math.max(st.count ? 12 : 0, pct)}%` }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.8, delay: i * 0.1, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {st.count > 0 && st.count}
                  </motion.div>
                  {st.count === 0 && <span className="self-center pl-3 text-xs text-slate-400">0</span>}
                </div>
                <span className="w-12 shrink-0 text-right text-[11px] text-slate-400">{conv !== null ? `${conv}%` : ''}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
