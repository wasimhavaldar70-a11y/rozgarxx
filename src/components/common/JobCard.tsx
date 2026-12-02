'use client';

import { tx, txf } from '../../i18n/tx';
import React from 'react';
import { motion } from 'motion/react';
import { MapPin, Clock, Lock, Heart, BadgeCheck, MessageSquare, Send } from 'lucide-react';
import { Job, getJobLocationDisplay } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { hasUnlockedCompanyAccess } from '../../lib/jobAccess';

interface JobCardProps {
  job: Job;
  onSelectJob: (job: Job) => void;
  onApplyJob: (job: Job) => void;
  onRequestUnlock?: () => void;
  onStartHRChat?: (job: Job) => void;
}

const timeAgo = (dateStr?: string) => {
  if (!dateStr) return tx('Recently');
  const ms = Date.now() - new Date(dateStr).getTime();
  if (!Number.isFinite(ms)) return tx('Recently');
  const days = Math.floor(ms / 86400000);
  if (days <= 0) return tx('Today');
  if (days === 1) return tx('1 day ago');
  if (days < 30) return txf('{n} days ago', { n: days });
  const months = Math.floor(days / 30);
  return months === 1 ? tx('1 month ago') : txf('{n} months ago', { n: months });
};

export const JobCard: React.FC<JobCardProps> = ({ job, onSelectJob, onApplyJob, onRequestUnlock, onStartHRChat }) => {
  const { user, isLoggedIn, candidateProfile, isJobSaved, toggleSaveJob } = useAuth();
  const saved = isJobSaved(job.id);
  const hasAccess =
    hasUnlockedCompanyAccess({ isLoggedIn, role: user?.role, candidateProfile }) &&
    !job.isRestrictedLocked;

  const locationDisplay = hasAccess
    ? getJobLocationDisplay(job)
    : 'Location hidden (sign up free to view)';
  const companyDisplay = hasAccess ? job.companyName : 'Employer hidden';
  const postedAgo = timeAgo(job.createdAt);

  // Derive smart attributes matching user screenshot
  const roleDisplay = job.jobRole || (job.category.toLowerCase().includes('labour') ? 'Labourer' : job.category || 'Executive');
  const experienceDisplay =
    job.experienceMinYears === 0
      ? 'Fresher'
      : txf('{a}–{b} Years', { a: job.experienceMinYears, b: job.experienceMaxYears });
  const englishDisplay = job.englishRequirement || (job.category.toLowerCase().includes('labour') || job.title.toLowerCase().includes('helper') ? 'No English Required' : 'Basic English Required');
  const educationDisplay = job.educationRequirement || 'Tenth Pass';
  const salaryValue = job.salaryMax || job.salaryMin;
  const salaryText = salaryValue ? `₹${salaryValue.toLocaleString('en-IN')}` : tx('As per role');
  const salaryUnit = job.salaryType === 'Per Annum' ? '/year' : job.salaryType === 'Negotiable' ? '' : '/month';
  const initials = (hasAccess ? job.companyName : job.category || 'Job')
    .split(/\s+/)
    .filter(w => /^[A-Za-z0-9\u0900-\u097F]/.test(w))
    .slice(0, 2)
    .map(w => w[0])
    .join('')
    .toUpperCase();
  const tones = ['bg-blue-50 text-blue-700', 'bg-emerald-50 text-emerald-700', 'bg-orange-50 text-orange-700', 'bg-rose-50 text-rose-700', 'bg-amber-50 text-amber-700'];
  const logoTone = tones[(job.title.length + (job.companyName || '').length) % tones.length];

  return (
    <motion.article
      onClick={() => onSelectJob(job)}
      whileHover={{ y: -4 }}
      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
      className="h-full bg-white rounded-[20px] border border-line hover:shadow-[0_20px_44px_-24px_rgba(15,23,42,0.35)] transition-shadow cursor-pointer flex flex-col p-5 min-w-0"
    >
      <div className="flex items-start gap-3">
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 overflow-hidden text-sm font-semibold ${hasAccess && job.companyLogo ? 'bg-white border border-line' : logoTone}`}>
          {hasAccess && job.companyLogo ? (
            <img src={job.companyLogo} alt="" className="w-full h-full object-contain" />
          ) : (
            initials
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-[15px] font-semibold text-ink leading-snug line-clamp-2">{tx(job.title)}</h3>
          <p className="mt-0.5 text-xs text-slate-500 flex items-center gap-1 min-w-0">
            <span className="truncate">{companyDisplay}</span>
            {hasAccess && job.companyVerified && <BadgeCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-label={tx("KYC-verified employer")} />}
            {!hasAccess && <Lock className="w-3 h-3 text-slate-400 shrink-0" />}
            {job.applicationCount > 0 && <span className="shrink-0">• {txf('{n} applicants', { n: job.applicationCount })}</span>}
          </p>
        </div>
        <motion.button
          type="button"
          whileTap={{ scale: 0.8 }}
          animate={saved ? { scale: [1, 1.25, 1] } : { scale: 1 }}
          transition={{ duration: 0.3 }}
          onClick={e => {
            e.stopPropagation();
            toggleSaveJob(job.id);
          }}
          aria-label={saved ? `Remove ${job.title} from saved jobs` : `Save ${job.title}`}
          aria-pressed={saved}
          className={`-mr-2 -mt-2 w-10 h-10 flex items-center justify-center rounded-full shrink-0 cursor-pointer transition-colors ${
            saved ? 'text-rose-500' : 'text-slate-300 hover:text-rose-500'
          }`}
        >
          <Heart className={`w-5 h-5 ${saved ? 'fill-current' : ''}`} />
        </motion.button>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        <span className="px-2.5 py-1 rounded-full bg-fuchsia-50 text-fuchsia-700 text-[11px] font-medium">{tx(experienceDisplay)}</span>
        <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-medium">{tx(job.jobType || "Full Time")}</span>
        <span className="px-2.5 py-1 rounded-full bg-orange-50 text-orange-700 text-[11px] font-medium">{tx(job.workMode || "Office")}</span>
      </div>

      <p className="mt-3 text-[13px] text-slate-500 leading-relaxed line-clamp-2">
        {tx(job.description) || `${roleDisplay} role. ${educationDisplay}. ${englishDisplay}.`}
      </p>

      <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500 min-w-0">
        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <span className="truncate">{locationDisplay}</span>
      </p>

      <div className="mt-auto pt-4">
        <div className="pt-4 border-t border-line flex items-center justify-between gap-3">
          <p className="text-lg font-semibold text-ink whitespace-nowrap">
            {salaryText}
            <span className="text-xs font-normal text-slate-400">{salaryUnit}</span>
          </p>
          <p className="flex items-center gap-1 text-xs text-slate-400 whitespace-nowrap">
            <Clock className="w-3.5 h-3.5" />
            {postedAgo}
          </p>
        </div>
        {user?.role !== 'employer' && user?.role !== 'super_admin' && (
          <div className="mt-3 flex items-center gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={e => {
                e.stopPropagation();
                if (!isLoggedIn) {
                  if (onRequestUnlock) onRequestUnlock();
                  else onSelectJob(job);
                  return;
                }
                onApplyJob(job);
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-full bg-gradient-hero text-white font-medium text-xs shadow-[0_8px_20px_-10px_rgba(124,58,237,0.7)] cursor-pointer whitespace-nowrap"
            >
              <Send className="w-4 h-4 shrink-0" />{tx("Apply Now")}</motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={e => {
                e.stopPropagation();
                if (!isLoggedIn) {
                  if (onRequestUnlock) onRequestUnlock();
                  else onSelectJob(job);
                  return;
                }
                if (onStartHRChat) onStartHRChat(job);
                else onSelectJob(job);
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-full border border-line text-ink font-medium text-xs hover:border-ink transition-colors cursor-pointer whitespace-nowrap"
            >
              <MessageSquare className="w-4 h-4 shrink-0" />{tx("Chat with HR")}</motion.button>
          </div>
        )}
      </div>
    </motion.article>
  );
};

/** Shimmering placeholder shown while job listings load. */
export const JobCardSkeleton: React.FC = () => (
  <div className="h-full bg-white rounded-[20px] border border-line p-5 animate-pulse" aria-hidden="true">
    <div className="flex items-start gap-3">
      <div className="w-11 h-11 rounded-xl bg-slate-100" />
      <div className="flex-1 space-y-2 pt-1">
        <div className="h-3.5 rounded bg-slate-100 w-3/4" />
        <div className="h-3 rounded bg-slate-100 w-1/2" />
      </div>
    </div>
    <div className="mt-4 flex gap-1.5">
      <div className="h-6 w-16 rounded-full bg-slate-100" />
      <div className="h-6 w-16 rounded-full bg-slate-100" />
      <div className="h-6 w-14 rounded-full bg-slate-100" />
    </div>
    <div className="mt-4 space-y-2">
      <div className="h-3 rounded bg-slate-100" />
      <div className="h-3 rounded bg-slate-100 w-5/6" />
    </div>
    <div className="mt-6 pt-4 border-t border-line flex justify-between">
      <div className="h-5 w-24 rounded bg-slate-100" />
      <div className="h-4 w-16 rounded bg-slate-100" />
    </div>
    <div className="mt-3 h-[42px] rounded-full bg-slate-100" />
  </div>
);

/** Friendly illustrated empty state. */
export const EmptyIllustration: React.FC<{ className?: string }> = ({ className = 'w-40 h-32' }) => (
  <svg viewBox="0 0 200 160" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="empty-g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#1f5eff" />
        <stop offset="55%" stopColor="#7c3aed" />
        <stop offset="100%" stopColor="#ec4899" />
      </linearGradient>
    </defs>
    <ellipse cx="100" cy="146" rx="70" ry="8" fill="#eef2f7" />
    <rect x="34" y="34" width="96" height="66" rx="12" fill="#fff" stroke="#e6eaf0" strokeWidth="2" />
    <rect x="46" y="48" width="22" height="22" rx="6" fill="#eef3ff" />
    <rect x="76" y="50" width="42" height="6" rx="3" fill="#e2e8f0" />
    <rect x="76" y="62" width="30" height="5" rx="2.5" fill="#eef2f7" />
    <rect x="46" y="80" width="72" height="6" rx="3" fill="#eef2f7" />
    <rect x="60" y="20" width="96" height="66" rx="12" fill="#fff" stroke="#e6eaf0" strokeWidth="2" opacity="0.6" />
    <circle cx="132" cy="96" r="24" fill="none" stroke="url(#empty-g)" strokeWidth="7" />
    <path d="M149 113 L168 132" stroke="url(#empty-g)" strokeWidth="9" strokeLinecap="round" />
  </svg>
);
