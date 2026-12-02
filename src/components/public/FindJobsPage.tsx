'use client';

import { tx, txf } from '../../i18n/tx';
import React, { useState, useMemo } from 'react';
import { PageHero } from '../common/PageHero';
import { AnimatedList, AnimatedItem } from '../common/Motion';
import {
  Search,
  MapPin,
  Filter,
  X,
  IndianRupee,
  Briefcase,
  Building,
  CheckCircle,
  Clock,
  Bookmark,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  RotateCcw,
  Building2,
  ArrowLeftRight,
  Home,
  Laptop,
  Factory,
  Calculator,
  TrendingUp,
  Landmark,
  HeartPulse,
  GraduationCap,
  UtensilsCrossed,
  ShoppingBag,
  Truck,
  Headphones,
  LayoutGrid,
  ChevronDown
} from 'lucide-react';
import { Job, getJobLocationDisplay } from '../../types';
import { JobCard, JobCardSkeleton, EmptyIllustration } from '../common/JobCard';
import { db } from '../../services/db';
import { MAHARASHTRA_DISTRICTS } from '../../data/maharashtra';
import { JOB_CATEGORIES } from '../../data/categories';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { MobileDrawer } from '../common/MobileDrawer';
import {
  hasUnlockedCompanyAccess,
  maskJobForViewer,
  PAYWALL_UNLOCK_MESSAGE
} from '../../lib/jobAccess';
import { Lock, ShieldCheck } from 'lucide-react';

const FILTER_ICON_MAP: Record<string, React.ElementType> = {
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

interface FindJobsPageProps {
  jobs?: Job[];
  initialSearch?: string;
  initialDistrict?: string;
  initialCategory?: string;
  onSelectJob: (job: Job) => void;
  onApplyJob: (job: Job) => void;
  onRequestUnlock?: () => void;
  onStartHRChat?: (job: Job) => void;
  isLoading?: boolean;
}

export const FindJobsPage: React.FC<FindJobsPageProps> = ({
  jobs: providedJobs,
  initialSearch = '',
  initialDistrict = 'All',
  initialCategory = 'All',
  onSelectJob,
  onApplyJob,
  onRequestUnlock,
  onStartHRChat,
  isLoading = false
}) => {
  const { user, isLoggedIn, candidateProfile, isJobSaved, toggleSaveJob } = useAuth();
  const { t } = useLanguage();
  const hasAccess = hasUnlockedCompanyAccess({ isLoggedIn, role: user?.role, candidateProfile });

  // Filters State
  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [district, setDistrict] = useState(initialDistrict);
  const [category, setCategory] = useState(initialCategory);
  const [jobType, setJobType] = useState('All');
  const [workMode, setWorkMode] = useState('All');
  const [minSalary, setMinSalary] = useState<number>(0);
  const [experience, setExperience] = useState<number>(0);
  const [sortBy, setSortBy] = useState<'latest' | 'salary_high' | 'featured'>('latest');
  const [datePosted, setDatePosted] = useState<'any' | '1' | '7' | '30'>('any');

  // Mobile Filters Drawer
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 9;

  // Synchronize internal state when props change (e.g. browser back/forward or new URL params)
  React.useEffect(() => {
    setSearchTerm(initialSearch || '');
    setDistrict(initialDistrict || 'All');
    setCategory(initialCategory || 'All');
    setCurrentPage(1);
  }, [initialSearch, initialDistrict, initialCategory]);

  const handleClearFilters = () => {
    setSearchTerm('');
    setDistrict('All');
    setCategory('All');
    setJobType('All');
    setWorkMode('All');
    setMinSalary(0);
    setExperience(0);
    setDatePosted('any');
    setSortBy('latest');
    setCurrentPage(1);
  };

  // Filter & Query
  const filteredJobs = useMemo(() => {
    const baseJobs = (providedJobs && providedJobs.length > 0 ? providedJobs : db.getJobs()).map((j) =>
      maskJobForViewer(j, hasAccess)
    );

    const jobs = baseJobs.filter((job) => {
      if (job.status !== 'approved') return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const hay = [
          job.title,
          job.description,
          job.category,
          ...(job.requiredSkills || []),
          ...(hasAccess && !job.isRestrictedLocked ? [job.companyName, job.district, job.city] : [])
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (hasAccess && district !== 'All' && job.district.toLowerCase() !== district.toLowerCase()) {
        return false;
      }
      if (category !== 'All' && job.category.toLowerCase() !== category.toLowerCase()) return false;
      if (jobType !== 'All' && job.jobType.toLowerCase() !== jobType.toLowerCase()) return false;
      if (workMode !== 'All' && job.workMode.toLowerCase() !== workMode.toLowerCase()) return false;
      if (minSalary > 0 && job.salaryMax < minSalary) return false;
      if (experience > 0 && job.experienceMaxYears < experience) return false;
      if (datePosted !== 'any') {
        const created = new Date(job.createdAt).getTime();
        if (!Number.isFinite(created) || Date.now() - created > Number(datePosted) * 86400000) return false;
      }
      return true;
    });

    if (sortBy === 'salary_high') {
      return [...jobs].sort((a, b) => b.salaryMax - a.salaryMax);
    }
    if (sortBy === 'featured') {
      return [...jobs].sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0));
    }
    return jobs;
  }, [providedJobs, hasAccess, searchTerm, district, category, jobType, workMode, minSalary, experience, sortBy, datePosted]);

  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / itemsPerPage));
  const paginatedJobs = filteredJobs.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const activeFilterCount =
    (district !== 'All' ? 1 : 0) +
    (category !== 'All' ? 1 : 0) +
    (jobType !== 'All' ? 1 : 0) +
    (workMode !== 'All' ? 1 : 0) +
    (minSalary > 0 ? 1 : 0) +
    (experience > 0 ? 1 : 0) +
    (datePosted !== 'any' ? 1 : 0) +
    (searchTerm.trim() ? 1 : 0);

  // Live counts per category (approved jobs only) for the filter list
  const categoryCounts = useMemo(() => {
    const base = providedJobs && providedJobs.length > 0 ? providedJobs : db.getJobs();
    const map: Record<string, number> = {};
    for (const j of base) {
      if (j.status !== 'approved') continue;
      const k = (j.category || '').toLowerCase();
      map[k] = (map[k] || 0) + 1;
    }
    return map;
  }, [providedJobs]);

  const [showAllCategories, setShowAllCategories] = useState(false);

  const resetPage = () => setCurrentPage(1);

  const activeChips: { label: string; clear: () => void }[] = [
    ...(searchTerm.trim() ? [{ label: `“${searchTerm.trim()}”`, clear: () => setSearchTerm('') }] : []),
    ...(district !== 'All' ? [{ label: district, clear: () => setDistrict('All') }] : []),
    ...(category !== 'All' ? [{ label: category, clear: () => setCategory('All') }] : []),
    ...(jobType !== 'All' ? [{ label: jobType, clear: () => setJobType('All') }] : []),
    ...(workMode !== 'All' ? [{ label: workMode, clear: () => setWorkMode('All') }] : []),
    ...(minSalary > 0 ? [{ label: `₹${(minSalary / 1000).toLocaleString('en-IN')}k+ / month`, clear: () => setMinSalary(0) }] : []),
    ...(experience > 0 ? [{ label: txf('{n}+ yrs exp', { n: experience }), clear: () => setExperience(0) }] : []),
    ...(datePosted !== 'any'
      ? [{ label: datePosted === '1' ? 'Last 24 hours' : `Last ${datePosted} days`, clear: () => setDatePosted('any') }]
      : [])
  ];

  const chipClass = (active: boolean) =>
    `min-h-[36px] px-3.5 rounded-full text-[13px] font-medium border transition-colors cursor-pointer ${
      active ? 'bg-ink border-ink text-white' : 'bg-white border-line text-slate-600 hover:border-slate-400 hover:text-ink'
    }`;

  const salaryPct = (minSalary / 80000) * 100;

  const renderFilters = (variant: 'sidebar' | 'drawer') => {
    const catList = showAllCategories ? JOB_CATEGORIES : JOB_CATEGORIES.slice(0, 5);
    return (
      <div className="divide-y divide-line">
        {variant === 'drawer' && (
          <section className="pb-5">
            <h4 className="text-sm font-semibold text-ink">{tx("District")}</h4>
            <div className="mt-3 relative">
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={district}
                onChange={e => {
                  setDistrict(e.target.value);
                  resetPage();
                }}
                className="w-full pl-10 pr-9 min-h-[46px] text-base sm:text-sm border border-line rounded-2xl bg-white appearance-none cursor-pointer"
              >
                <option value="All">{tx("All Maharashtra districts")}</option>
                {MAHARASHTRA_DISTRICTS.map(d => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </section>
        )}

        {/* Category */}
        <section className={variant === 'drawer' ? 'py-5' : 'pb-5'}>
          <h4 className="text-sm font-semibold text-ink">{tx("Category")}</h4>
          <ul className="mt-3 space-y-1" role="list">
            {[{ id: 'all', name: 'All', iconName: '' }, ...catList].map(c => {
              const Icon = c.id === 'all' ? LayoutGrid : FILTER_ICON_MAP[c.iconName] || Briefcase;
              const active = category.toLowerCase() === c.name.toLowerCase();
              const count = c.id === 'all' ? undefined : categoryCounts[c.name.toLowerCase()] || 0;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setCategory(c.name);
                      resetPage();
                    }}
                    className={`w-full flex items-center gap-3 px-2.5 min-h-[42px] rounded-xl text-left text-[13px] transition-colors cursor-pointer ${
                      active ? 'bg-ink text-white' : 'text-slate-600 hover:bg-paper hover:text-ink'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        active ? 'bg-gradient-hero text-white' : 'bg-paper text-ink'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    <span className="flex-1 min-w-0 truncate font-medium">{c.id === 'all' ? tx("All categories") : tx(c.name)}</span>
                    {count !== undefined && count > 0 && (
                      <span className={`text-[11px] tabular-nums ${active ? 'text-white/70' : 'text-slate-400'}`}>{count}</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            onClick={() => setShowAllCategories(v => !v)}
            className="mt-2 ml-2.5 inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-ink cursor-pointer"
          >
            {showAllCategories ? tx("Show fewer") : txf('Show all {n}', { n: JOB_CATEGORIES.length })}
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showAllCategories ? 'rotate-180' : ''}`} />
          </button>
        </section>

        {/* Salary */}
        <section className="py-5">
          <div className="flex items-baseline justify-between">
            <h4 className="text-sm font-semibold text-ink">{tx("Minimum salary")}</h4>
            <span className="text-xs text-slate-400">{tx("per month")}</span>
          </div>
          <p className="mt-2 text-2xl font-semibold text-ink tabular-nums">
            {minSalary > 0 ? (
              <>
                ₹{minSalary.toLocaleString('en-IN')}
                <span className="text-sm font-normal text-slate-400">{minSalary >= 80000 ? '+' : tx(" or more")}</span>
              </>
            ) : (
              <span className="text-slate-400 font-normal text-lg">{tx("Any salary")}</span>
            )}
          </p>
          <input
            type="range"
            min="0"
            max="80000"
            step="5000"
            value={minSalary}
            aria-label={tx("Minimum monthly salary")}
            onChange={e => {
              setMinSalary(Number(e.target.value));
              resetPage();
            }}
            className="salary-range mt-3 w-full"
            style={{ ['--fill' as string]: `${salaryPct}%` }}
          />
          <div className="mt-3 flex flex-wrap gap-1.5">
            {[10000, 20000, 30000, 50000].map(v => (
              <button
                key={v}
                type="button"
                onClick={() => {
                  setMinSalary(minSalary === v ? 0 : v);
                  resetPage();
                }}
                className={chipClass(minSalary === v)}
              >
                ₹{v / 1000}k+
              </button>
            ))}
          </div>
        </section>

        {/* Job type */}
        <section className="py-5">
          <h4 className="text-sm font-semibold text-ink">{tx("Job type")}</h4>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {['All', 'Full Time', 'Part Time', 'Internship', 'Contract'].map(type => (
              <button
                key={type}
                type="button"
                aria-pressed={jobType === type}
                onClick={() => {
                  setJobType(type);
                  resetPage();
                }}
                className={chipClass(jobType === type)}
              >
                {type === 'All' ? tx("Any") : tx(type)}
              </button>
            ))}
          </div>
        </section>

        {/* Work mode */}
        <section className="py-5">
          <h4 className="text-sm font-semibold text-ink">{tx("Work mode")}</h4>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {([
              ['Office', Building2],
              ['Hybrid', ArrowLeftRight],
              ['Remote', Home]
            ] as const).map(([mode, Icon]) => {
              const active = workMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setWorkMode(active ? 'All' : mode);
                    resetPage();
                  }}
                  className={`flex flex-col items-center justify-center gap-1.5 min-h-[72px] rounded-2xl border text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? 'border-transparent bg-gradient-hero text-white shadow-[0_10px_24px_-12px_rgba(124,58,237,0.8)]'
                      : 'border-line bg-white text-slate-600 hover:border-slate-400 hover:text-ink'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {tx(mode)}
                </button>
              );
            })}
          </div>
        </section>

        {/* Experience */}
        <section className="py-5">
          <h4 className="text-sm font-semibold text-ink">{tx("Experience")}</h4>
          <div className="mt-3 grid grid-cols-4 p-1 rounded-full bg-paper border border-line">
            {([
              [0, 'Any'],
              [1, '1+ yr'],
              [3, '3+ yrs'],
              [5, '5+ yrs']
            ] as const).map(([val, label]) => (
              <button
                key={val}
                type="button"
                aria-pressed={experience === val}
                onClick={() => {
                  setExperience(val);
                  resetPage();
                }}
                className={`min-h-[34px] rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  experience === val ? 'bg-white text-ink shadow-sm' : 'text-slate-500 hover:text-ink'
                }`}
              >
                {tx(label)}
              </button>
            ))}
          </div>
        </section>

        {/* Date posted */}
        <section className="pt-5">
          <h4 className="text-sm font-semibold text-ink">{tx("Date posted")}</h4>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {([
              ['any', 'Any time'],
              ['1', '24 hours'],
              ['7', '7 days'],
              ['30', '30 days']
            ] as const).map(([val, label]) => (
              <button
                key={val}
                type="button"
                aria-pressed={datePosted === val}
                onClick={() => {
                  setDatePosted(val);
                  resetPage();
                }}
                className={chipClass(datePosted === val)}
              >
                {tx(label)}
              </button>
            ))}
          </div>
        </section>
      </div>
    );
  };

  return (
    <div className="bg-paper min-h-screen pb-10">
      {/* Dark header band with title and pill search (overlaps into content) */}
      <PageHero title={tx("Find your next")} highlight={tx("job")} subtitle={tx("Verified openings across all 36 districts of Maharashtra.")} overlap />
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-10 sm:-mt-12">
        <div className="mb-8 p-[1.5px] rounded-[24px] sm:rounded-full bg-gradient-to-r from-[#1f5eff]/60 via-[#a855f7]/60 to-[#ec4899]/60 shadow-[0_28px_60px_-26px_rgba(124,58,237,0.55)] focus-within:from-[#1f5eff] focus-within:via-[#a855f7] focus-within:to-[#ec4899] transition-all">
        <div className="p-2 rounded-[22.5px] sm:rounded-full bg-gradient-to-r from-[#f4f7ff] via-white to-[#fbf5ff]">
          <div className="flex flex-col md:flex-row gap-2 md:items-center">
            <div className="flex-1 min-w-0 relative flex items-center">
              <span className="absolute left-1.5 w-9 h-9 rounded-full bg-gradient-hero text-white flex items-center justify-center pointer-events-none shadow-[0_6px_14px_-6px_rgba(124,58,237,0.8)]">
                <Search className="w-4 h-4" />
              </span>
              <input
                type="text"
                value={searchTerm}
                onChange={e => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder={tx("Search job title, skills, or company...")}
                aria-label={tx("Search job title, skills, or company")}
                className="w-full pl-14 pr-10 min-h-[50px] py-2.5 bg-transparent text-base sm:text-sm text-ink placeholder:text-slate-400 rounded-full outline-none"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label={tx("Clear search query")}
                  className="absolute right-2 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-slate-600 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="md:w-64 relative flex items-center rounded-full bg-white/80 border border-[#e7e3fb]">
              <MapPin className="w-5 h-5 text-[#a855f7] absolute left-3.5 pointer-events-none" />
              <select
                value={district}
                onChange={e => {
                  setDistrict(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label={tx("Filter by district")}
                className="w-full pl-11 pr-8 min-h-[50px] py-2.5 bg-transparent text-base sm:text-sm text-ink rounded-full outline-none appearance-none cursor-pointer"
              >
                <option value="All">{tx("All Maharashtra Districts")}</option>
                {MAHARASHTRA_DISTRICTS.map(d => (
                  <option key={d.id} value={d.name}>
                    {d.name} ({d.marathiName})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setMobileFiltersOpen(true)}
              className="lg:hidden flex items-center justify-center gap-2 min-h-[48px] py-2.5 px-5 bg-ink hover:bg-slate-800 rounded-full text-sm font-medium text-white whitespace-nowrap cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4 shrink-0" />
              <span>{tx("Filters")}{' '}{activeFilterCount > 0 ? `(${activeFilterCount})` : ''}</span>
            </button>
          </div>
        </div>
        </div>

        {/* Layout Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* DESKTOP SIDEBAR FILTERS (1024px+) */}
          <aside className="hidden lg:block lg:col-span-1 h-fit">
            <div className="rounded-[24px] bg-white border border-line overflow-hidden">
              <div className="relative overflow-hidden isolate bg-ink text-white px-5 py-4">
                <div aria-hidden="true" className="hero-mesh w-[180px] h-[180px] -top-20 -right-12 bg-[#a855f7] opacity-60 -z-10" />
                <div aria-hidden="true" className="hero-mesh w-[160px] h-[160px] -bottom-24 left-0 bg-[#1f5eff] opacity-60 -z-10" />
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold">
                    <SlidersHorizontal className="w-4 h-4" />{tx("Refine search")}</span>
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="inline-flex items-center gap-1 text-xs text-white/70 hover:text-white cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />{tx("Reset")}</button>
                  )}
                </div>
                <p className="mt-2 text-xs text-white/60">
                  <span className="text-2xl font-semibold text-white tabular-nums mr-1">{filteredJobs.length}</span>
                  {filteredJobs.length === 1 ? tx("job matches") : tx("jobs match")}
                  {activeFilterCount > 0 ? ` · ${txf(activeFilterCount === 1 ? '{n} filter on' : '{n} filters on', { n: activeFilterCount })}` : ''}
                </p>
              </div>
              <div className="p-5">{renderFilters('sidebar')}</div>
            </div>
          </aside>

          {/* MAIN RESULTS COLUMN */}
          <main className="lg:col-span-3 min-w-0">
            {/* Header / Sort bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div className="text-xs sm:text-sm text-slate-600">{tx("Showing")}{' '}
                <span className="font-semibold text-slate-900">
                  {filteredJobs.length}
                </span>{' '}{tx("vacancies across Maharashtra")}{district !== 'All' && ` in ${district}`}
                {category !== 'All' && ` for ${category}`}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 whitespace-nowrap">{tx("Sort by:")}</span>
                <select
                  value={sortBy}
                  onChange={e => setSortBy(e.target.value as any)}
                  aria-label={tx("Sort job results")}
                  className="px-3 min-h-[40px] py-1.5 text-sm sm:text-xs bg-white border border-slate-200 rounded-xl font-medium text-slate-700 cursor-pointer"
                >
                  <option value="latest">{tx("Latest Vacancies")}</option>
                  <option value="salary_high">{tx("Highest Salary")}</option>
                  <option value="featured">{tx("Featured First")}</option>
                </select>
              </div>
            </div>

            {activeChips.length > 0 && (
              <div className="mb-4 flex flex-wrap items-center gap-2">
                {activeChips.map(chip => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => {
                      chip.clear();
                      setCurrentPage(1);
                    }}
                    className="group inline-flex items-center gap-1.5 min-h-[34px] pl-3.5 pr-2 rounded-full bg-white border border-line text-[13px] font-medium text-ink hover:border-ink cursor-pointer"
                    aria-label={`Remove filter ${chip.label}`}
                  >
                    {tx(chip.label)}
                    <span className="w-5 h-5 rounded-full bg-paper group-hover:bg-ink group-hover:text-white flex items-center justify-center transition-colors">
                      <X className="w-3 h-3" />
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="min-h-[34px] px-2 text-[13px] font-medium text-blue-600 hover:text-ink cursor-pointer"
                >{tx("Clear all")}</button>
              </div>
            )}

            {/* Free sign-up banner for anonymous visitors */}
            {!hasAccess && (
              <div className="mb-4 bg-gradient-to-r from-amber-50 to-indigo-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <p className="text-xs sm:text-sm font-medium text-slate-800">{PAYWALL_UNLOCK_MESSAGE}</p>
                </div>
                {onRequestUnlock && (
                  <button
                    type="button"
                    onClick={onRequestUnlock}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-xs whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 shrink-0"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />{tx("Sign Up Free")}</button>
                )}
              </div>
            )}

            {/* Job Cards */}
            {isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <JobCardSkeleton key={i} />
                ))}
              </div>
            ) : paginatedJobs.length === 0 ? (
              <div className="bg-white px-6 py-14 text-center rounded-[24px] border border-line">
                <EmptyIllustration className="w-44 h-36 mx-auto" />
                <h3 className="mt-2 text-lg font-semibold text-ink">{tx("No jobs match these filters")}</h3>
                <p className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">{tx("Try another district, a wider date range or fewer keywords. New openings are added every day.")}</p>
                <button
                  onClick={handleClearFilters}
                  className="mt-5 px-6 min-h-[44px] bg-ink hover:bg-slate-800 text-white font-medium text-sm rounded-full transition-colors cursor-pointer"
                >{tx("Clear all filters")}</button>
              </div>
            ) : (
              <AnimatedList className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {paginatedJobs.map((job, i) => (
                  <AnimatedItem key={job.id} index={i} className="h-full">
                    <JobCard
                      job={job}
                      onSelectJob={onSelectJob}
                      onApplyJob={onApplyJob}
                      onRequestUnlock={onRequestUnlock}
                  onStartHRChat={onStartHRChat}
                    />
                  </AnimatedItem>
                ))}
              </AnimatedList>
            )}

{/* Pagination Controls */}
{totalPages > 1 && (
  <div className="mt-8 flex items-center justify-center gap-2 text-xs">
    <button
      type="button"
      disabled={currentPage === 1}
      onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
      aria-label={tx("Previous page")}
      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-slate-200 bg-white disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
    >
      <ChevronLeft className="w-4 h-4" />
    </button>
    <span className="px-3 py-2 text-slate-600 font-semibold text-xs sm:text-sm">{tx("Page")}{' '}{currentPage}{' '}{tx("of")}{' '}{totalPages}
    </span>
    <button
      type="button"
      disabled={currentPage === totalPages}
      onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
      aria-label={tx("Next page")}
      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-slate-200 bg-white disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
    >
      <ChevronRight className="w-4 h-4" />
    </button>
  </div>
)}
          </main>
        </div>
      </div>

      {/* SLIDE-IN MOBILE & TABLET FILTERS DRAWER */}
      <MobileDrawer
        isOpen={mobileFiltersOpen}
        onClose={() => setMobileFiltersOpen(false)}
        title={tx("Filter Jobs")}
        subtitle={txf(filteredJobs.length === 1 ? '{n} matching vacancy' : '{n} matching vacancies', { n: filteredJobs.length })}
        side="right"
        hideAboveClass="lg:hidden"
        footer={
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={handleClearFilters}
              className="flex-1 min-h-[46px] px-3 text-sm font-medium border border-line bg-white rounded-full text-slate-700 hover:border-ink cursor-pointer"
            >{tx("Reset")}</button>
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="flex-[2] min-h-[46px] px-3 text-sm font-semibold bg-gradient-hero text-white rounded-full cursor-pointer"
            >{txf(filteredJobs.length === 1 ? 'Show {n} job' : 'Show {n} jobs', { n: filteredJobs.length })}
            </button>
          </div>
        }
      >
        {renderFilters('drawer')}
      </MobileDrawer>
    </div>
  );
};
