'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  BadgeCheck,
  MessageSquare,
  MapPin,
  Languages,
  IndianRupee,
  ShieldCheck,
  ArrowRight,
  Building2,
  Briefcase,
  Users
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import type { Company, Job } from '../../types';

const reveal = (i: number) => ({
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-40px' },
  transition: { type: 'spring' as const, stiffness: 260, damping: 26, delay: i * 0.06 }
});

/* ---------------------------------------------------------------- */
/* Why RozgarX — "the usual job hunt" vs RozgarX, row by row.        */
/* Every RozgarX claim here matches how the product works.           */
/* ---------------------------------------------------------------- */
const WHY_ROWS = [
  {
    icon: IndianRupee,
    usual: 'Paying an agent or consultant just to get an interview',
    ours: 'Search, chat with HR and apply for ₹0',
    detail: 'Every job on RozgarX is free to apply. No placement fee, ever.'
  },
  {
    icon: ShieldCheck,
    usual: 'Fake posts that ask for a “registration fee”',
    ours: 'Every employer is KYC-checked before posting',
    detail: 'Companies verify a GSTIN, Udyam certificate or official email, and our team reviews each job.'
  },
  {
    icon: MessageSquare,
    usual: 'Giving your phone number to strangers',
    ours: 'Chat with HR inside RozgarX',
    detail: 'Your number stays private until you decide to share it.'
  },
  {
    icon: MapPin,
    usual: 'Big-city listings that ignore your town',
    ours: 'Jobs in all 36 districts, close to home',
    detail: 'From Pune IT parks to Kolhapur MIDC, filter by the district you live in.'
  },
  {
    icon: Languages,
    usual: 'English-only forms that slow you down',
    ours: 'Use it in English, मराठी or हिंदी',
    detail: 'Switch language any time from the top bar.'
  }
];

export const WhyRozgarX: React.FC = () => {
  return (
    <section className="relative overflow-hidden isolate bg-ink text-white py-16 sm:py-24">
      <div className="absolute inset-0 -z-10 pointer-events-none" aria-hidden="true">
        <div className="hero-mesh animate-blob-a w-[420px] h-[420px] -top-40 -left-32 bg-[#1f5eff] opacity-50" />
        <div className="hero-mesh animate-blob-b w-[380px] h-[380px] -bottom-48 right-[-80px] bg-[#ec4899] opacity-40" />
        <div
          className="absolute inset-0 opacity-[0.08]"
          style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,0.7) 1px, transparent 1px)', backgroundSize: '22px 22px' }}
        />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 lg:gap-14">
        <div className="lg:col-span-4 lg:sticky lg:top-28 self-start">
          <h2 className="text-3xl sm:text-[44px] font-light leading-tight tracking-tight">
            Why job seekers choose <span className="font-semibold text-gradient-hero">RozgarX</span>
          </h2>
          <p className="mt-4 text-sm sm:text-base text-white/65 leading-relaxed max-w-sm">
            Looking for work in Maharashtra usually means fees, fake posts and long trips to the city. Here is what changes.
          </p>
          <div className="mt-8 flex items-end gap-3">
            <span className="text-6xl sm:text-7xl font-semibold leading-none text-gradient-hero">₹0</span>
            <span className="pb-2 text-sm text-white/60 leading-snug">
              to search, chat
              <br />
              and apply
            </span>
          </div>
        </div>

        <ol className="lg:col-span-8 space-y-3 sm:space-y-4" role="list">
          {WHY_ROWS.map((row, i) => {
            const Icon = row.icon;
            return (
              <motion.li
                key={row.ours}
                initial="hidden"
                whileInView="shown"
                viewport={{ once: true, margin: '-60px' }}
                className="group relative rounded-[24px] bg-white/[0.04] border border-white/10 hover:border-white/25 hover:bg-white/[0.07] transition-colors p-5 sm:p-6"
              >
                <div className="flex items-start gap-4 sm:gap-5">
                  <motion.span
                    variants={{ hidden: { scale: 0.6, opacity: 0 }, shown: { scale: 1, opacity: 1 } }}
                    transition={{ type: 'spring', stiffness: 400, damping: 22, delay: 0.1 + i * 0.04 }}
                    className="w-12 h-12 rounded-2xl bg-gradient-hero flex items-center justify-center shrink-0 shadow-[0_10px_30px_-10px_rgba(124,58,237,0.8)]"
                  >
                    <Icon className="w-5 h-5" />
                  </motion.span>
                  <div className="min-w-0 flex-1">
                    <p className="relative inline-block text-[13px] sm:text-sm text-white/45">
                      <span className="sr-only">Usually: </span>
                      {row.usual}
                      <motion.span
                        aria-hidden="true"
                        variants={{ hidden: { scaleX: 0 }, shown: { scaleX: 1 } }}
                        transition={{ duration: 0.5, ease: 'easeOut', delay: 0.25 + i * 0.04 }}
                        className="absolute left-0 right-0 top-1/2 h-[1.5px] bg-rose-400/80 origin-left"
                      />
                    </p>
                    <motion.h3
                      variants={{ hidden: { opacity: 0, x: -12 }, shown: { opacity: 1, x: 0 } }}
                      transition={{ duration: 0.4, ease: 'easeOut', delay: 0.55 + i * 0.04 }}
                      className="mt-1.5 text-lg sm:text-2xl font-semibold leading-snug"
                    >
                      {row.ours}
                    </motion.h3>
                    <motion.p
                      variants={{ hidden: { opacity: 0 }, shown: { opacity: 1 } }}
                      transition={{ duration: 0.4, delay: 0.7 + i * 0.04 }}
                      className="mt-1.5 text-sm text-white/60 leading-relaxed"
                    >
                      {row.detail}
                    </motion.p>
                  </div>
                </div>
              </motion.li>
            );
          })}
        </ol>
      </div>
    </section>
  );
};

/* ---------------------------------------------------------------- */
/* Top hiring companies — real verified companies from /api/companies */
/* Only shown when names are unlocked (signed-in users).             */
/* ---------------------------------------------------------------- */
export const TopHiringCompanies: React.FC<{ jobs: Job[]; onViewCompanies: () => void }> = ({ jobs, onViewCompanies }) => {
  const { isLoggedIn } = useAuth();
  const [companies, setCompanies] = useState<Company[]>([]);

  useEffect(() => {
    if (!isLoggedIn) {
      setCompanies([]);
      return;
    }
    let active = true;
    (async () => {
      try {
        let token = '';
        if (supabase) {
          const { data } = await supabase.auth.getSession();
          token = data?.session?.access_token || '';
        }
        const res = await fetch('/api/companies', { headers: token ? { Authorization: `Bearer ${token}` } : {} });
        const data = await res.json();
        if (active && data?.success && data.accessUnlocked && Array.isArray(data.companies)) {
          setCompanies((data.companies as Company[]).filter(c => !c.isRestrictedLocked).slice(0, 8));
        }
      } catch {
        // section simply stays hidden
      }
    })();
    return () => {
      active = false;
    };
  }, [isLoggedIn]);

  if (companies.length === 0) return null;

  const openJobs = (c: Company) =>
    jobs.filter(j => j.companyId === c.id || j.companyName?.toLowerCase() === c.name.toLowerCase()).length;

  return (
    <section className="py-14 sm:py-20 bg-paper">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8">
          <div>
            <h2 className="text-3xl sm:text-[44px] font-light text-ink leading-tight tracking-tight">
              Top hiring <span className="font-semibold">companies</span>
            </h2>
            <p className="mt-2 text-sm text-slate-500">Verified employers currently on RozgarX.</p>
          </div>
          <button
            type="button"
            onClick={onViewCompanies}
            className="self-start sm:self-auto min-h-[44px] px-5 inline-flex items-center gap-1.5 text-sm font-medium text-ink rounded-full border border-slate-300 hover:border-ink bg-white whitespace-nowrap cursor-pointer transition-colors"
          >
            All companies
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {companies.map((c, i) => {
            const count = openJobs(c);
            return (
              <motion.div
                key={c.id}
                {...reveal(i)}
                whileHover={{ y: -4 }}
                className="bg-white rounded-[22px] border border-line p-5 flex flex-col gap-4 hover:shadow-[0_18px_40px_-24px_rgba(15,23,42,0.35)] transition-shadow"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-12 h-12 rounded-2xl bg-paper border border-line flex items-center justify-center overflow-hidden shrink-0">
                    {c.logoUrl ? <img src={c.logoUrl} alt="" className="w-full h-full object-contain" /> : <Building2 className="w-5 h-5 text-slate-400" />}
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1 font-semibold text-ink truncate">
                      <span className="truncate">{c.name}</span>
                      {c.verificationStatus === 'Verified' && <BadgeCheck className="w-4 h-4 text-blue-600 shrink-0" />}
                    </span>
                    <span className="block text-xs text-slate-500 truncate">{c.industry}</span>
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="flex items-center gap-1 min-w-0">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{c.district}</span>
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 font-medium whitespace-nowrap">
                    {count} open {count === 1 ? 'job' : 'jobs'}
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

/* ---------------------------------------------------------------- */
/* Employer call to action                                           */
/* ---------------------------------------------------------------- */
export const EmployerCTA: React.FC<{ onPostJob: () => void; onRegisterEmployer: () => void }> = ({ onPostJob, onRegisterEmployer }) => {
  const { isLoggedIn, user } = useAuth();
  if (isLoggedIn && user?.role === 'candidate') return null;

  const points = [
    { icon: Briefcase, text: 'Post vacancies across all 36 districts' },
    { icon: MessageSquare, text: 'Chat with applicants inside your dashboard' },
    { icon: Users, text: 'Search local candidates by skill and district' }
  ];

  return (
    <section className="py-14 sm:py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          {...reveal(0)}
          className="relative overflow-hidden isolate rounded-[32px] bg-ink text-white p-7 sm:p-12 grid lg:grid-cols-2 gap-8 items-center"
        >
          <div aria-hidden="true" className="absolute inset-0 -z-10">
            <div className="hero-mesh animate-blob-a w-[420px] h-[420px] -top-40 -right-20 bg-[#1f5eff]" />
            <div className="hero-mesh animate-blob-b w-[360px] h-[360px] -bottom-44 right-[30%] bg-[#a855f7]" />
            <div className="hero-mesh animate-blob-a w-[300px] h-[300px] bottom-0 -right-10 bg-[#ec4899] opacity-50" style={{ animationDelay: '-8s' }} />
          </div>
          <div>
            <p className="text-sm text-slate-300">For employers</p>
            <h2 className="mt-1 text-3xl sm:text-[44px] font-light leading-tight tracking-tight">
              Hiring in <span className="font-semibold">Maharashtra?</span>
            </h2>
            <p className="mt-3 text-slate-300 max-w-md">
              Complete a quick KYC check, then post your vacancy and start receiving applications from nearby job seekers.
            </p>
            <div className="mt-7 flex flex-col sm:flex-row gap-3">
              <motion.button
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={isLoggedIn ? onPostJob : onRegisterEmployer}
                className="inline-flex items-center justify-center gap-2 px-7 min-h-[50px] rounded-full bg-white text-ink font-medium hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Post a job
                <ArrowRight className="w-4 h-4" />
              </motion.button>
              {!isLoggedIn && (
                <button
                  type="button"
                  onClick={onRegisterEmployer}
                  className="inline-flex items-center justify-center px-7 min-h-[50px] rounded-full border border-white/25 text-white font-medium hover:bg-white/10 transition-colors cursor-pointer"
                >
                  Create employer account
                </button>
              )}
            </div>
          </div>
          <ul className="space-y-3">
            {points.map((p, i) => {
              const Icon = p.icon;
              return (
                <motion.li
                  key={p.text}
                  {...reveal(i + 1)}
                  className="flex items-center gap-4 rounded-2xl bg-white/10 border border-white/15 backdrop-blur px-4 py-4"
                >
                  <span className="w-10 h-10 rounded-xl bg-gradient-hero flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="text-sm sm:text-base">{p.text}</span>
                </motion.li>
              );
            })}
          </ul>
        </motion.div>
      </div>
    </section>
  );
};
