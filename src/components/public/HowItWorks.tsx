'use client';

import { tx } from '../../i18n/tx';
import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  UserCheck,
  FileCheck2,
  Search,
  Send,
  Building,
  FilePlus,
  Users,
  Award,
  ArrowRight
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';

interface HowItWorksProps {
  onOpenAuth: (mode?: 'login' | 'register_candidate' | 'register_employer') => void;
  onOpenPostJob?: () => void;
}

export const HowItWorks: React.FC<HowItWorksProps> = ({ onOpenAuth, onOpenPostJob }) => {
  const { t } = useLanguage();
  const { isLoggedIn, user } = useAuth();
  const isCandidateSignedIn = Boolean(isLoggedIn && user?.role === 'candidate');

  const seekerSteps = [
    {
      num: '01',
      icon: UserCheck,
      title: tx("1. Create Account"),
      desc: tx("Sign up free with mobile & district. No registration or placement fees.")
    },
    {
      num: '02',
      icon: FileCheck2,
      title: tx("2. Complete Profile"),
      desc: tx("Add education, skills, work experience, and upload your resume.")
    },
    {
      num: '03',
      icon: Search,
      title: tx("3. Find Jobs"),
      desc: tx("Filter by Maharashtra district, category, job type, and salary.")
    },
    {
      num: '04',
      icon: Send,
      title: tx("4. Apply Directly"),
      desc: tx("Apply directly to verified employers with zero extra placement or per-job fees.")
    }
  ];

  const employerSteps = [
    {
      num: '01',
      icon: Building,
      title: tx("1. Register Company"),
      desc: tx("Create business profile and submit verification documents.")
    },
    {
      num: '02',
      icon: FilePlus,
      title: tx("2. Post Vacancy"),
      desc: tx("Select subscription plan or claim 1 Free job vacancy post.")
    },
    {
      num: '03',
      icon: Users,
      title: tx("3. Receive Applications"),
      desc: tx("Access candidates, view resumes, and filter matching skills.")
    },
    {
      num: '04',
      icon: Award,
      title: tx("4. Hire Employees"),
      desc: tx("Shortlist, schedule interviews, and hire Maharashtra talent.")
    }
  ];

  const [audience, setAudience] = React.useState<'seeker' | 'employer'>('seeker');
  const [active, setActive] = React.useState(0);
  const [paused, setPaused] = React.useState(false);
  const reduce = useReducedMotion();
  const steps = audience === 'seeker' ? seekerSteps : employerSteps;

  // A click holds the chosen step for a while before autoplay resumes
  const [heldAt, setHeldAt] = React.useState(0);
  React.useEffect(() => {
    if (!heldAt) return;
    const id = window.setTimeout(() => setHeldAt(0), 9000);
    return () => window.clearTimeout(id);
  }, [heldAt]);

  React.useEffect(() => {
    if (reduce || paused || heldAt) return;
    const id = window.setInterval(() => setActive(a => (a + 1) % 4), 3500);
    return () => window.clearInterval(id);
  }, [reduce, paused, audience, heldAt]);

  const cta =
    audience === 'seeker'
      ? { label: isCandidateSignedIn ? 'Browse jobs' : 'Create free account', onClick: () => onOpenAuth('register_candidate') }
      : {
          label: tx("Post a job"),
          onClick: () => (isLoggedIn && onOpenPostJob ? onOpenPostJob() : onOpenAuth('register_employer'))
        };
  const progress = ((active + 1) / steps.length) * 100;

  return (
    <section
      id="how-it-works"
      className="relative overflow-hidden isolate py-16 sm:py-24 scroll-mt-20 bg-gradient-to-br from-[#f3f6ff] via-[#fbfbff] to-[#f8f2ff]"
    >
      {/* blueprint grid, fading out towards the edges */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(rgba(31,94,255,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(31,94,255,0.07) 1px, transparent 1px)',
          backgroundSize: '44px 44px',
          maskImage: 'radial-gradient(ellipse 70% 65% at 70% 55%, black 20%, transparent 75%)',
          WebkitMaskImage: 'radial-gradient(ellipse 70% 65% at 70% 55%, black 20%, transparent 75%)'
        }}
      />
      {/* hairlines top and bottom */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#a855f7]/30 to-transparent" />
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#1f5eff]/25 to-transparent" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div>
            <h2 className="text-3xl sm:text-[44px] font-light text-ink leading-tight tracking-tight">{tx("How it")}{' '}<span className="font-semibold">{tx("works")}</span>
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              {audience === 'seeker' ? tx("From sign-up to applying, in about five minutes.") : tx("From KYC to your first hire, all in one dashboard.")}
            </p>
          </div>

          <div role="tablist" aria-label={tx("Who is this for")} className="self-start md:self-auto inline-flex p-1 rounded-full bg-paper border border-line">
            {(['seeker', 'employer'] as const).map(a => (
              <button
                key={a}
                role="tab"
                aria-selected={audience === a}
                type="button"
                onClick={() => {
                  setAudience(a);
                  setActive(0);
                }}
                className={`relative px-5 min-h-[42px] rounded-full text-sm font-medium cursor-pointer transition-colors ${
                  audience === a ? 'text-white' : 'text-slate-500 hover:text-ink'
                }`}
              >
                {audience === a && (
                  <motion.span layoutId="hiw-pill" className="absolute inset-0 rounded-full bg-gradient-hero" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
                )}
                <span className="relative">{a === 'seeker' ? tx("I want a job") : tx("I want to hire")}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-12 grid lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          {/* Stepper */}
          <ol
            className="lg:col-span-6 relative"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
          >
            {/* rail */}
            <span aria-hidden="true" className="absolute left-[27px] top-7 bottom-7 w-[2px] bg-line rounded-full overflow-hidden">
              <motion.span
                className="block w-full bg-gradient-to-b from-[#1f5eff] via-[#a855f7] to-[#ec4899]"
                initial={false}
                animate={{ height: `${progress}%` }}
                transition={{ duration: reduce ? 0 : 0.6, ease: [0.16, 1, 0.3, 1] }}
              />
            </span>
            {steps.map((step, i) => {
              const on = i === active;
              const done = i < active;
              const Icon = step.icon;
              return (
                <li key={`${audience}-${step.num}`} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setActive(i);
                      setHeldAt(Date.now());
                    }}
                    aria-current={on ? 'step' : undefined}
                    className={`w-full flex items-start gap-5 text-left p-3 pr-5 rounded-[24px] cursor-pointer transition-colors ${
                      on ? 'bg-white shadow-[0_18px_40px_-24px_rgba(15,23,42,0.35)] ring-1 ring-line' : 'hover:bg-white/60'
                    }`}
                  >
                    <span
                      className={`relative z-[1] w-[34px] h-[34px] mt-1 ml-[11px] rounded-full flex items-center justify-center shrink-0 transition-all duration-300 ${
                        on
                          ? 'bg-gradient-hero text-white scale-125 shadow-[0_10px_24px_-8px_rgba(124,58,237,0.8)]'
                          : done
                            ? 'bg-ink text-white'
                            : 'bg-white text-slate-400 border-2 border-line'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="flex-1 min-w-0 pt-0.5">
                      <span className={`block text-xs font-medium ${on ? 'text-[#a855f7]' : 'text-slate-400'}`}>{tx("Step")}{' '}{step.num}</span>
                      <span className={`block text-lg sm:text-xl font-semibold leading-snug ${on ? 'text-ink' : 'text-slate-600'}`}>
                        {step.title.replace(/^\d+\.\s*/, '')}
                      </span>
                      <AnimatePresence initial={false}>
                        {on && (
                          <motion.span
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.3 }}
                            className="block overflow-hidden"
                          >
                            <span className="block pt-1.5 text-sm text-slate-500 leading-relaxed">{tx(step.desc)}</span>
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </span>
                  </button>
                </li>
              );
            })}
            <li className="pl-[72px] pt-5">
              <button
                type="button"
                onClick={cta.onClick}
                className="inline-flex items-center gap-2 px-6 min-h-[48px] rounded-full bg-ink hover:bg-slate-800 text-white text-sm font-medium cursor-pointer transition-colors"
              >
                {tx(cta.label)}
                <ArrowRight className="w-4 h-4" />
              </button>
            </li>
          </ol>

          {/* Phone preview */}
          <div className="lg:col-span-6 flex justify-center">
            <div className="relative">
              {/* ripple rings */}
              <div aria-hidden="true" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
                {[360, 500, 640].map((size, i) => (
                  <motion.span
                    key={size}
                    className="absolute left-1/2 top-1/2 rounded-full border border-[#a855f7]/20"
                    style={{ width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 }}
                    animate={reduce ? undefined : { scale: [1, 1.04, 1], opacity: [0.9, 0.4, 0.9] }}
                    transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut', delay: i * 1.2 }}
                  />
                ))}
              </div>
              <div aria-hidden="true" className="absolute -inset-6 rounded-[60px] bg-gradient-hero opacity-25 blur-2xl" />
              <motion.div
                animate={reduce ? undefined : { y: [0, -8, 0] }}
                transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
                className="relative w-[270px] sm:w-[300px] h-[540px] sm:h-[580px] rounded-[44px] bg-ink p-3 shadow-[0_40px_80px_-30px_rgba(15,23,42,0.6)]"
              >
                <div className="absolute top-5 left-1/2 -translate-x-1/2 w-20 h-5 rounded-full bg-black z-10" />
                <div className="h-full w-full rounded-[34px] bg-paper overflow-hidden relative">
                  {/* app bar */}
                  <div className="pt-11 px-5 pb-3 bg-white border-b border-line flex items-center justify-between">
                    <span className="text-sm font-semibold text-ink">
                      Rozgar<span className="text-gradient-hero">X</span>
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {active + 1}/{steps.length}
                    </span>
                  </div>
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={`${audience}-${active}`}
                      initial={reduce ? false : { opacity: 0, x: 30 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={reduce ? undefined : { opacity: 0, x: -30 }}
                      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                      className="p-5"
                    >
                      <PhoneScreen audience={audience} step={active} />
                    </motion.div>
                  </AnimatePresence>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

/* ------------------------------------------------------------------ */
/* Mini product screens shown inside the phone for each step           */
/* ------------------------------------------------------------------ */
const Pop: React.FC<{ delay?: number; className?: string; children: React.ReactNode }> = ({ delay = 0, className = '', children }) => (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.35, delay, ease: [0.16, 1, 0.3, 1] }}
    className={className}
  >
    {children}
  </motion.div>
);

const Line: React.FC<{ w: string; className?: string }> = ({ w, className = 'bg-slate-200' }) => (
  <span className={`block h-2 rounded-full ${className}`} style={{ width: w }} />
);

const PhoneScreen: React.FC<{ audience: 'seeker' | 'employer'; step: number }> = ({ audience, step }) => {
  if (audience === 'seeker') {
    if (step === 0)
      return (
        <div>
          <p className="text-lg font-semibold text-ink">{tx("Create your free account")}</p>
          <p className="text-[11px] text-slate-500 mt-1">{tx("No fees. Takes a minute.")}</p>
          <Pop delay={0.15} className="mt-5 rounded-2xl bg-white border border-line p-3">
            <span className="text-[10px] text-slate-400">{tx("Mobile number")}</span>
            <span className="mt-1 block text-sm font-medium text-ink tabular-nums">+91 98•••• 4210</span>
          </Pop>
          <Pop delay={0.3} className="mt-3 rounded-2xl bg-white border border-line p-3">
            <span className="text-[10px] text-slate-400">{tx("Your district")}</span>
            <span className="mt-1 block text-sm font-medium text-ink">{tx("Kolhapur")}</span>
          </Pop>
          <Pop delay={0.45} className="mt-3 flex gap-2 justify-center">
            {['4', '7', '1', '9'].map((d, i) => (
              <motion.span
                key={i}
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.55 + i * 0.12, type: 'spring', stiffness: 400, damping: 18 }}
                className="w-10 h-11 rounded-xl bg-white border-2 border-[#a855f7]/40 flex items-center justify-center text-base font-semibold text-ink"
              >
                {d}
              </motion.span>
            ))}
          </Pop>
          <Pop delay={1.1} className="mt-5 h-11 rounded-full bg-gradient-hero text-white text-sm font-medium flex items-center justify-center">{tx("Verify & continue")}</Pop>
        </div>
      );
    if (step === 1)
      return (
        <div>
          <p className="text-lg font-semibold text-ink">{tx("Build your profile")}</p>
          <Pop delay={0.1} className="mt-4 rounded-2xl bg-white border border-line p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-slate-500">{tx("Profile strength")}</span>
              <span className="text-sm font-semibold text-ink">85%</span>
            </div>
            <span className="mt-2 block h-2 rounded-full bg-slate-100 overflow-hidden">
              <motion.span className="block h-full bg-gradient-hero" initial={{ width: '20%' }} animate={{ width: '85%' }} transition={{ duration: 1.2, delay: 0.3, ease: 'easeOut' }} />
            </span>
          </Pop>
          {[
            ['Education', 'ITI · Fitter'],
            ['Experience', '2 years'],
            ['Resume', 'Ravi_CV.pdf']
          ].map(([k, v], i) => (
            <Pop key={k} delay={0.4 + i * 0.15} className="mt-2.5 flex items-center gap-3 rounded-2xl bg-white border border-line p-3">
              <span className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center text-[11px]">✓</span>
              <span className="flex-1">
                <span className="block text-[10px] text-slate-400">{k}</span>
                <span className="block text-xs font-medium text-ink">{v}</span>
              </span>
            </Pop>
          ))}
          <Pop delay={0.9} className="mt-3 flex flex-wrap gap-1.5">
            {['CNC', 'Welding', 'Quality check'].map(t => (
              <span key={t} className="px-2.5 py-1 rounded-full bg-[#f3e8ff] text-[#7c3aed] text-[10px] font-medium">
                {t}
              </span>
            ))}
          </Pop>
        </div>
      );
    if (step === 2)
      return (
        <div>
          <Pop className="rounded-full bg-white border border-line pl-3.5 pr-1.5 h-10 flex items-center gap-2 text-xs text-slate-500">
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{tx("CNC operator")}</span>
            <span className="ml-auto shrink-0 px-2 py-1 rounded-full bg-ink text-white text-[10px]">{tx("Kolhapur")}</span>
          </Pop>
          <p className="mt-4 text-[11px] text-slate-500">{tx("12 jobs near you")}</p>
          {[
            ['CNC Machine Operator', '₹22,000', 'bg-orange-50 text-orange-700', 'SA'],
            ['Quality Inspector', '₹19,500', 'bg-emerald-50 text-emerald-700', 'KF'],
            ['Production Helper', '₹15,000', 'bg-blue-50 text-blue-700', 'MT']
          ].map(([t, sal, tone, ini], i) => (
            <Pop key={t} delay={0.15 + i * 0.15} className="mt-2.5 rounded-2xl bg-white border border-line p-3 flex items-center gap-3">
              <span className={`w-9 h-9 rounded-xl flex items-center justify-center text-[11px] font-semibold ${tone}`}>{ini}</span>
              <span className="flex-1 min-w-0">
                <span className="block text-xs font-semibold text-ink truncate">{t}</span>
                <span className="block text-[10px] text-slate-400">{tx("Shiroli MIDC · Full time")}</span>
              </span>
              <span className="text-xs font-semibold text-ink">{sal}</span>
            </Pop>
          ))}
        </div>
      );
    return (
      <div className="text-center pt-6">
        <motion.span
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 14, delay: 0.1 }}
          className="mx-auto w-20 h-20 rounded-full bg-gradient-hero text-white flex items-center justify-center shadow-[0_16px_40px_-12px_rgba(124,58,237,0.8)]"
        >
          <Send className="w-8 h-8" />
        </motion.span>
        <Pop delay={0.35}>
          <p className="mt-5 text-lg font-semibold text-ink">{tx("Application sent!")}</p>
          <p className="mt-1 text-[11px] text-slate-500">{tx("CNC Machine Operator · Shiroli MIDC")}</p>
        </Pop>
        <Pop delay={0.55} className="mt-6 rounded-2xl bg-white border border-line p-3 text-left">
          <span className="text-[10px] text-slate-400">{tx("Paid to apply")}</span>
          <span className="block text-2xl font-semibold text-ink">₹0</span>
        </Pop>
        <Pop delay={0.75} className="mt-3 h-11 rounded-full border border-line bg-white text-sm font-medium text-ink flex items-center justify-center">{tx("Chat with HR")}</Pop>
      </div>
    );
  }

  // Employer screens
  if (step === 0)
    return (
      <div>
        <p className="text-lg font-semibold text-ink">{tx("Verify your company")}</p>
        <p className="text-[11px] text-slate-500 mt-1">{tx("Any one document is enough.")}</p>
        {[
          ['GSTIN', '27ABCDE1234F1Z5', true],
          ['Udyam certificate', 'Optional', false],
          ['Company email', 'hr@precisionauto.in', true]
        ].map(([k, v, ok], i) => (
          <Pop key={String(k)} delay={0.15 + i * 0.15} className="mt-3 rounded-2xl bg-white border border-line p-3 flex items-center gap-3">
            <span className="flex-1 min-w-0">
              <span className="block text-[10px] text-slate-400">{k}</span>
              <span className="block text-xs font-medium text-ink truncate tabular-nums">{v}</span>
            </span>
            {ok ? (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.6 + i * 0.2, type: 'spring', stiffness: 400, damping: 16 }}
                className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center text-[11px]"
              >
                ✓
              </motion.span>
            ) : (
              <span className="w-6 h-6 rounded-full border-2 border-dashed border-slate-300" />
            )}
          </Pop>
        ))}
        <Pop delay={1.1} className="mt-5 rounded-2xl bg-emerald-50 text-emerald-700 text-xs font-medium p-3 text-center">{tx("KYC submitted for review")}</Pop>
      </div>
    );
  if (step === 1)
    return (
      <div>
        <p className="text-lg font-semibold text-ink">{tx("Post a job")}</p>
        {[
          ['Job title', 'CNC Machine Operator'],
          ['District', 'Kolhapur · Shiroli MIDC'],
          ['Salary', '₹18,000 – ₹24,000 / month']
        ].map(([k, v], i) => (
          <Pop key={k} delay={0.1 + i * 0.15} className="mt-3 rounded-2xl bg-white border border-line p-3">
            <span className="block text-[10px] text-slate-400">{k}</span>
            <span className="block text-xs font-medium text-ink">{v}</span>
          </Pop>
        ))}
        <Pop delay={0.6} className="mt-3 flex items-center justify-between rounded-2xl bg-white border border-line p-3">
          <span className="text-xs text-ink">{tx("Show my phone")}</span>
          <span className="w-9 h-5 rounded-full bg-gradient-hero relative">
            <span className="absolute right-0.5 top-0.5 w-4 h-4 rounded-full bg-white" />
          </span>
        </Pop>
        <Pop delay={0.8} className="mt-5 h-11 rounded-full bg-gradient-hero text-white text-sm font-medium flex items-center justify-center">{tx("Publish job")}</Pop>
      </div>
    );
  if (step === 2)
    return (
      <div>
        <div className="flex items-center justify-between">
          <p className="text-lg font-semibold text-ink">{tx("Applicants")}</p>
          <motion.span
            initial={{ scale: 0.5 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 400, damping: 14 }}
            className="px-2.5 py-1 rounded-full bg-gradient-hero text-white text-[10px] font-semibold"
          >{tx("+8 new")}</motion.span>
        </div>
        {[
          ['Ravi Patil', '2 yrs · CNC', 92, 'bg-orange-100 text-orange-700'],
          ['Sneha Jadhav', 'ITI · Fitter', 86, 'bg-pink-100 text-pink-700'],
          ['Amit Kamble', 'Fresher · Diploma', 74, 'bg-blue-100 text-blue-700']
        ].map(([n, d, score, tone], i) => (
          <Pop key={String(n)} delay={0.15 + i * 0.15} className="mt-3 rounded-2xl bg-white border border-line p-3 flex items-center gap-3">
            <span className={`w-9 h-9 rounded-full flex items-center justify-center text-[11px] font-semibold ${tone}`}>
              {String(n)
                .split(' ')
                .map(w => w[0])
                .join('')}
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-xs font-semibold text-ink">{n}</span>
              <span className="block text-[10px] text-slate-400">{d}</span>
            </span>
            <span className="text-[11px] font-semibold text-[#7c3aed]">{score}%</span>
          </Pop>
        ))}
        <Pop delay={0.7} className="mt-4 grid grid-cols-2 gap-2">
          <span className="h-10 rounded-full border border-line bg-white text-xs font-medium text-ink flex items-center justify-center">{tx("Message")}</span>
          <span className="h-10 rounded-full bg-ink text-white text-xs font-medium flex items-center justify-center">{tx("Shortlist")}</span>
        </Pop>
      </div>
    );
  return (
    <div className="text-center pt-6">
      <motion.span
        initial={{ scale: 0, rotate: -20 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 14, delay: 0.1 }}
        className="mx-auto w-20 h-20 rounded-full bg-gradient-hero text-white flex items-center justify-center shadow-[0_16px_40px_-12px_rgba(124,58,237,0.8)]"
      >
        <Award className="w-9 h-9" />
      </motion.span>
      <Pop delay={0.35}>
        <p className="mt-5 text-lg font-semibold text-ink">{tx("Position filled!")}</p>
        <p className="mt-1 text-[11px] text-slate-500">{tx("Ravi Patil joins on 1 Jan")}</p>
      </Pop>
      <Pop delay={0.55} className="mt-6 rounded-2xl bg-white border border-line p-3 text-left space-y-2">
        <Line w="70%" />
        <Line w="45%" />
        <Line w="60%" className="bg-[#e9d5ff]" />
      </Pop>
    </div>
  );
};
