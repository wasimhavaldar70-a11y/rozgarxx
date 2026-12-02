'use client';

import { tx } from '../../i18n/tx';
import React, { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Search, MapPin, ChevronRight, CalendarCheck, CheckCircle2, BadgeCheck, Briefcase, MessageSquare } from 'lucide-react';
import { MAHARASHTRA_DISTRICTS } from '../../data/maharashtra';
import { useAuth } from '../../context/AuthContext';
import { db } from '../../services/db';
import { CountUp } from '../common/Motion';
import type { Job } from '../../types';

interface HeroProps {
  jobs?: Job[];
  onSearch: (params: { search?: string; district?: string }) => void;
  onOpenAuth: (mode?: 'login' | 'register_candidate' | 'register_employer') => void;
  onOpenPostJob?: () => void;
  onSelectJob?: (job: Job) => void;
}

export const Hero: React.FC<HeroProps> = ({ jobs = [], onSearch, onOpenAuth, onOpenPostJob, onSelectJob }) => {
  const { isLoggedIn, user } = useAuth();
  const reduce = Boolean(useReducedMotion());
  const isCandidateSignedIn = Boolean(isLoggedIn && user?.role === 'candidate');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('All');
  const [stats, setStats] = useState(() => db.getLiveStats());

  useEffect(() => {
    fetch('/api/stats')
      .then(res => res.json())
      .then(data => {
        if (data?.success && data?.stats) setStats(data.stats);
      })
      .catch(() => {});
  }, []);

  const featuredJob = useMemo(
    () => jobs.find(j => j.status === 'approved' || !j.status) || null,
    [jobs]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch({ search: searchTerm, district: selectedDistrict !== 'All' ? selectedDistrict : undefined });
  };

  const liveCount = stats.liveJobsCount || jobs.length;

  const float = (delay: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 16, scale: 0.95 },
          animate: { opacity: 1, y: 0, scale: 1 },
          transition: { type: 'spring' as const, stiffness: 260, damping: 22, delay }
        };

  const salary = featuredJob
    ? `₹${(featuredJob.salaryMax || featuredJob.salaryMin || 0).toLocaleString('en-IN')}`
    : '₹25,000';

  return (
    <section className="relative overflow-hidden bg-ink isolate">
      {/* animated gradient mesh */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="hero-mesh animate-blob-a w-[520px] h-[520px] -top-40 right-[-80px] bg-[#1f5eff] opacity-70" />
        <div className="hero-mesh animate-blob-b w-[460px] h-[460px] top-24 right-[18%] bg-[#a855f7] opacity-60" />
        <div className="hero-mesh animate-blob-a w-[380px] h-[380px] bottom-[-120px] right-[-40px] bg-[#ec4899]" style={{ animationDelay: '-6s' }} />
        <div className="hero-mesh animate-blob-b w-[300px] h-[300px] bottom-10 right-[38%] bg-[#fb923c] opacity-40" style={{ animationDelay: '-10s' }} />
        <div className="hero-mesh animate-blob-b w-[360px] h-[360px] -bottom-40 -left-32 bg-[#60a5fa] opacity-30" />
        {/* dark veil keeps the left column crisp and readable */}
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/75 to-transparent" />
        {/* fine dotted texture */}
        <div
          className="absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.14) 1px, transparent 1px)',
            backgroundSize: '22px 22px',
            maskImage: 'linear-gradient(to bottom, black, transparent 85%)',
            WebkitMaskImage: 'linear-gradient(to bottom, black, transparent 85%)'
          }}
        />
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-16 pb-12 sm:pb-20 grid lg:grid-cols-2 gap-12 items-center">
        {/* LEFT */}
        <div className="min-w-0">
          <motion.span
            initial={reduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 mb-5 pl-1.5 pr-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur border border-white/15 text-xs sm:text-sm text-white/85"
          >
            <span className="px-2 py-0.5 rounded-full bg-gradient-hero text-white text-[11px] font-semibold">{tx("Free")}</span>{tx("No registration or placement fees for job seekers")}</motion.span>
          <motion.h1
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="text-[38px] leading-[1.12] sm:text-6xl sm:leading-[1.08] font-light text-white tracking-tight"
          >{tx('hero.before')}{tx('hero.before') ? ' ' : ''}<span className="font-semibold text-gradient-hero">{tx('hero.highlight')}</span>{' '}{tx('hero.after')}<br />
            <span className="font-semibold">{tx("close to home")}</span>
          </motion.h1>
          <p className="mt-4 text-base sm:text-lg text-slate-300 max-w-md">{tx("Browse, search and apply for jobs across all 36 districts of Maharashtra. Free for job seekers.")}</p>
          <p lang="mr" className="mt-1 text-sm text-slate-400">
            तुमच्या जिल्ह्यात, तुमची नोकरी.
          </p>

          {/* floating search card */}
          <motion.form
            onSubmit={handleSubmit}
            initial={reduce ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="mt-8 bg-white rounded-[22px] p-2.5 shadow-[0_30px_70px_-20px_rgba(124,58,237,0.6)] ring-1 ring-white/20 flex flex-col sm:flex-row gap-2.5 max-w-xl"
          >
            <label className="flex-1 min-w-0 flex items-center gap-3 rounded-2xl border border-line px-4 py-2.5 focus-within:border-blue-400 transition-colors">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="flex flex-col min-w-0 flex-1">
                <span className="text-[11px] text-slate-500">{tx("Search")}</span>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder={tx("Job title or skill")}
                  className="w-full text-[15px] text-ink placeholder:text-ink/80 bg-transparent outline-none"
                />
              </span>
            </label>
            <label className="sm:w-48 min-w-0 flex items-center gap-3 rounded-2xl border border-line px-4 py-2.5 focus-within:border-blue-400 transition-colors">
              <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="flex flex-col min-w-0 flex-1">
                <span className="text-[11px] text-slate-500">{tx("Location")}</span>
                <select
                  value={selectedDistrict}
                  onChange={e => setSelectedDistrict(e.target.value)}
                  className="w-full text-[15px] text-ink bg-transparent outline-none appearance-none cursor-pointer truncate"
                >
                  <option value="All">{tx("All districts")}</option>
                  {MAHARASHTRA_DISTRICTS.map(d => (
                    <option key={d.id} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </span>
            </label>
            <motion.button
              whileTap={{ scale: 0.94 }}
              type="submit"
              aria-label={tx("Search jobs")}
              className="min-h-[56px] sm:w-[60px] rounded-2xl bg-gradient-hero text-white flex items-center justify-center gap-2 cursor-pointer shadow-[0_10px_30px_-8px_rgba(124,58,237,0.6)]"
            >
              <Search className="w-5 h-5" />
              <span className="sm:hidden font-medium">{tx("Search jobs")}</span>
            </motion.button>
          </motion.form>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <button
              type="button"
              onClick={() => document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' })}
              className="inline-flex items-center gap-1 text-sm font-medium text-white hover:text-white/75 cursor-pointer"
            >{tx("How it works")}<ChevronRight className="w-4 h-4" />
            </button>
            {!isCandidateSignedIn && (
              <button
                type="button"
                onClick={() => (isLoggedIn && onOpenPostJob ? onOpenPostJob() : onOpenAuth('register_employer'))}
                className="inline-flex items-center gap-1 text-sm font-medium text-slate-300 hover:text-white cursor-pointer"
              >{tx("Hiring? Post a job free")}<ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* RIGHT: composed product preview */}
        <div className="relative min-w-0 h-[380px] sm:h-[440px] hidden min-[420px]:block">
          {/* main job card */}
          <motion.button
            type="button"
            onClick={() => featuredJob && onSelectJob?.(featuredJob)}
            {...float(0.15)}
            className="absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2 w-[300px] sm:w-[340px] rounded-[26px] p-[2px] gradient-ring shadow-[0_40px_90px_-30px_rgba(124,58,237,0.55)] text-left cursor-pointer"
          >
            <div className="bg-white rounded-[24px] p-5">
            <div className="flex items-start gap-3">
              <span className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <Briefcase className="w-5 h-5" />
              </span>
              <span className="min-w-0">
                <span className="block font-semibold text-ink truncate">
                  {tx(featuredJob?.title) || tx("CNC Machine Operator")}
                </span>
                <span className="block text-xs text-slate-500 truncate">
                  {featuredJob && !featuredJob.isRestrictedLocked ? featuredJob.companyName : tx("Verified employer")}
                </span>
              </span>
            </div>
            <span className="mt-4 flex flex-wrap gap-1.5">
              <span className="px-2.5 py-1 rounded-full bg-violet-50 text-blue-700 text-[11px] font-medium">
                {featuredJob?.jobType || tx("Full Time")}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-medium">
                {featuredJob ? (featuredJob.experienceMinYears === 0 ? tx("Fresher") : `${featuredJob.experienceMinYears}+ yrs`) : tx("Fresher")}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-orange-50 text-orange-700 text-[11px] font-medium">
                {featuredJob?.workMode || tx("Office")}
              </span>
            </span>
            <span className="mt-4 pt-4 border-t border-line flex items-center justify-between">
              <span className="text-lg font-semibold text-ink">
                {salary}
                <span className="text-xs font-normal text-slate-400">{tx("/month")}</span>
              </span>
              <span className="px-4 py-2 rounded-full bg-gradient-hero text-white text-xs font-medium">{tx("Apply free")}</span>
            </span>
            </div>
          </motion.button>

          {/* floating chips */}
          <motion.div
            {...float(0.35)}
            className="absolute left-[4%] top-[8%] w-12 h-12 rounded-full bg-gradient-hero text-white flex items-center justify-center shadow-[0_12px_30px_-8px_rgba(236,72,153,0.6)]"
          >
            <CalendarCheck className="w-5 h-5" />
          </motion.div>

          <motion.div
            {...float(0.5)}
            className="absolute right-[2%] top-[10%] bg-white rounded-2xl shadow-[0_20px_40px_-16px_rgba(0,0,0,0.5)] px-3.5 py-2.5 flex items-center gap-2.5"
          >
            <span className="w-8 h-8 rounded-full bg-gradient-hero text-white flex items-center justify-center">
              <MessageSquare className="w-4 h-4" />
            </span>
            <span className="text-xs">
              <span className="block font-semibold text-ink">{tx("Chat with HR")}</span>
              <span className="block text-slate-500">{tx("Your number stays private")}</span>
            </span>
          </motion.div>

          <motion.div
            {...float(0.65)}
            className="absolute left-[2%] bottom-[16%] bg-white rounded-2xl shadow-[0_20px_40px_-16px_rgba(0,0,0,0.5)] px-3.5 py-2.5 flex items-center gap-2.5"
          >
            <CheckCircle2 className="w-6 h-6 text-blue-600" />
            <span className="text-xs">
              <span className="block font-semibold text-ink">{tx("Application sent")}</span>
              <span className="block text-slate-500">{tx("Applying is free")}</span>
            </span>
          </motion.div>

          <motion.div
            {...float(0.8)}
            className="absolute right-[6%] bottom-[8%] w-11 h-11 rounded-full bg-white shadow-[0_20px_40px_-16px_rgba(0,0,0,0.5)] flex items-center justify-center"
          >
            <BadgeCheck className="w-5 h-5 text-blue-600" />
          </motion.div>
        </div>
      </div>

      {/* stats strip */}
      <div className="relative border-t border-white/10 bg-white/[0.04] backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-3 gap-4 text-center sm:text-left">
          <div>
            <p className="text-2xl sm:text-4xl font-semibold text-white">
              <CountUp value={36} />
            </p>
            <p className="text-xs sm:text-sm text-slate-400">{tx("Districts covered")}</p>
          </div>
          <div>
            <p className="text-2xl sm:text-4xl font-semibold text-white">
              <CountUp value={liveCount} />
            </p>
            <p className="text-xs sm:text-sm text-slate-400">{tx("Live jobs right now")}</p>
          </div>
          <div>
            <p className="text-2xl sm:text-4xl font-semibold text-white">₹0</p>
            <p className="text-xs sm:text-sm text-slate-400">{tx("To search and apply")}</p>
          </div>
        </div>
      </div>
    </section>
  );
};
