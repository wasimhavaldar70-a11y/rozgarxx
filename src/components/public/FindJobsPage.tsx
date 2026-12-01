'use client';

import React, { useState, useMemo } from 'react';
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
  RotateCcw
} from 'lucide-react';
import { Job, getJobLocationDisplay } from '../../types';
import { JobCard } from '../common/JobCard';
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

interface FindJobsPageProps {
  jobs?: Job[];
  initialSearch?: string;
  initialDistrict?: string;
  initialCategory?: string;
  onSelectJob: (job: Job) => void;
  onApplyJob: (job: Job) => void;
  onRequestUnlock?: () => void;
}

export const FindJobsPage: React.FC<FindJobsPageProps> = ({
  jobs: providedJobs,
  initialSearch = '',
  initialDistrict = 'All',
  initialCategory = 'All',
  onSelectJob,
  onApplyJob,
  onRequestUnlock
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

  // Mobile Filters Drawer
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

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
      return true;
    });

    if (sortBy === 'salary_high') {
      return [...jobs].sort((a, b) => b.salaryMax - a.salaryMax);
    }
    if (sortBy === 'featured') {
      return [...jobs].sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0));
    }
    return jobs;
  }, [providedJobs, hasAccess, searchTerm, district, category, jobType, workMode, minSalary, experience, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / itemsPerPage));
  const paginatedJobs = filteredJobs.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const activeFilterCount =
    (district !== 'All' ? 1 : 0) +
    (category !== 'All' ? 1 : 0) +
    (jobType !== 'All' ? 1 : 0) +
    (workMode !== 'All' ? 1 : 0) +
    (minSalary > 0 ? 1 : 0) +
    (experience > 0 ? 1 : 0) +
    (searchTerm.trim() ? 1 : 0);

  return (
    <div className="bg-slate-50 min-h-screen py-6 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Search Banner */}
        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-xs mb-5 sm:mb-6">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="flex-1 min-w-0 relative flex items-center">
              <Search className="w-5 h-5 text-slate-400 absolute left-3.5 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search job title, skills, or company..."
                aria-label="Search job title, skills, or company"
                className="w-full pl-11 pr-10 min-h-[46px] py-2.5 bg-slate-50 text-base sm:text-sm border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label="Clear search query"
                  className="absolute right-2 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-slate-600 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="md:w-64 relative flex items-center">
              <MapPin className="w-5 h-5 text-slate-400 absolute left-3.5 pointer-events-none" />
              <select
                value={district}
                onChange={e => {
                  setDistrict(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter by district"
                className="w-full pl-11 pr-8 min-h-[46px] py-2.5 bg-slate-50 text-base sm:text-sm border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              >
                <option value="All">All Maharashtra Districts</option>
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
              className="lg:hidden flex items-center justify-center gap-2 min-h-[44px] py-2.5 px-4 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 whitespace-nowrap cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4 text-blue-600 shrink-0" />
              <span>Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}</span>
            </button>
          </div>
        </div>

        {/* Layout Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* DESKTOP SIDEBAR FILTERS (1024px+) */}
          <aside className="hidden lg:block lg:col-span-1 bg-white p-5 rounded-2xl border border-slate-200 h-fit sticky top-20 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-blue-600" />
                <h3 className="font-bold text-slate-900 text-sm">Refine Search</h3>
              </div>
              {activeFilterCount > 0 && (
                <button
                  onClick={handleClearFilters}
                  className="text-xs text-blue-600 hover:underline flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              )}
            </div>

            {/* Category Filter */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">Category</label>
              <select
                value={category}
                onChange={e => {
                  setCategory(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full p-2 text-xs border border-slate-200 rounded-lg bg-slate-50"
              >
                <option value="All">All Categories</option>
                {JOB_CATEGORIES.map(c => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Job Type Filter */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">Job Type</label>
              <div className="space-y-1.5 text-xs text-slate-600">
                {['All', 'Full Time', 'Part Time', 'Internship', 'Contract'].map(type => (
                  <label key={type} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="jobType"
                      checked={jobType === type}
                      onChange={() => {
                        setJobType(type);
                        setCurrentPage(1);
                      }}
                      className="text-blue-600 focus:ring-blue-500 rounded"
                    />
                    <span>{type}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Work Mode Filter */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">Work Mode</label>
              <div className="space-y-1.5 text-xs text-slate-600">
                {['All', 'Office', 'Hybrid', 'Remote'].map(mode => (
                  <label key={mode} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="workMode"
                      checked={workMode === mode}
                      onChange={() => {
                        setWorkMode(mode);
                        setCurrentPage(1);
                      }}
                      className="text-blue-600 focus:ring-blue-500 rounded"
                    />
                    <span>{mode}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Minimum Salary Slider */}
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Min Monthly Salary</span>
                <span className="text-blue-600">
                  {minSalary > 0 ? `₹${minSalary.toLocaleString('en-IN')}` : 'Any'}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="80000"
                step="5000"
                value={minSalary}
                onChange={e => {
                  setMinSalary(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="w-full accent-blue-600"
              />
              <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                <span>₹0</span>
                <span>₹40k</span>
                <span>₹80k+</span>
              </div>
            </div>

            {/* Max Experience */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Experience Level
              </label>
              <select
                value={experience}
                onChange={e => {
                  setExperience(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="w-full p-2 text-xs border border-slate-200 rounded-lg bg-slate-50"
              >
                <option value={0}>Any Experience / Fresher</option>
                <option value={1}>1+ Years Experience</option>
                <option value={3}>3+ Years Experience</option>
                <option value={5}>5+ Years Experience</option>
              </select>
            </div>
          </aside>

          {/* MAIN RESULTS COLUMN */}
          <main className="lg:col-span-3 min-w-0">
            {/* Header / Sort bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div className="text-xs sm:text-sm text-slate-600">
                Showing{' '}
                <span className="font-bold text-slate-900">
                  {filteredJobs.length}
                </span>{' '}
                vacancies across Maharashtra
                {district !== 'All' && ` in ${district}`}
                {category !== 'All' && ` for ${category}`}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 whitespace-nowrap">Sort by:</span>
                <select
                  value={sortBy}
                  onChange={e => setSortBy(e.target.value as any)}
                  aria-label="Sort job results"
                  className="px-3 min-h-[40px] py-1.5 text-sm sm:text-xs bg-white border border-slate-200 rounded-xl font-medium text-slate-700 cursor-pointer"
                >
                  <option value="latest">Latest Vacancies</option>
                  <option value="salary_high">Highest Salary</option>
                  <option value="featured">Featured First</option>
                </select>
              </div>
            </div>

            {/* Paywall Unlock Banner for unregistered / unpaid visitors */}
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
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 shrink-0"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Unlock Now (₹234.82)
                  </button>
                )}
              </div>
            )}

            {/* Job Cards */}
            {paginatedJobs.length === 0 ? (
              <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
                <Briefcase className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <h3 className="text-base font-bold text-slate-800">
                  No matching jobs found
                </h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  We couldn’t find any active vacancies matching your current filters. Try resetting
                  district or keyword filters.
                </p>
                <button
                  onClick={handleClearFilters}
                  className="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs rounded-lg transition-colors"
                >
                  Reset All Filters
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {paginatedJobs.map(job => (
                  <JobCard
                    key={job.id}
                    job={job}
                    onSelectJob={onSelectJob}
                    onApplyJob={onApplyJob}
                    onRequestUnlock={onRequestUnlock}
                  />
                ))}
              </div>
            )}

{/* Pagination Controls */}
{totalPages > 1 && (
  <div className="mt-8 flex items-center justify-center gap-2 text-xs">
    <button
      type="button"
      disabled={currentPage === 1}
      onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
      aria-label="Previous page"
      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-slate-200 bg-white disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
    >
      <ChevronLeft className="w-4 h-4" />
    </button>
    <span className="px-3 py-2 text-slate-600 font-semibold text-xs sm:text-sm">
      Page {currentPage} of {totalPages}
    </span>
    <button
      type="button"
      disabled={currentPage === totalPages}
      onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
      aria-label="Next page"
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
        title="Filter Jobs"
        subtitle={`${filteredJobs.length} matching vacancies`}
        side="right"
        hideAboveClass="lg:hidden"
        footer={
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={handleClearFilters}
              className="flex-1 min-h-[44px] px-3 text-xs font-semibold border border-slate-300 bg-white rounded-xl text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="flex-1 min-h-[44px] px-3 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl cursor-pointer"
            >
              Apply Filters ({filteredJobs.length})
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          {/* District */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">District</label>
            <select
              value={district}
              onChange={e => setDistrict(e.target.value)}
              className="w-full px-3 min-h-[44px] text-base sm:text-sm border border-slate-200 rounded-xl bg-white"
            >
              <option value="All">All Maharashtra Districts</option>
              {MAHARASHTRA_DISTRICTS.map(d => (
                <option key={d.id} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          {/* Category */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Category</label>
            <select
              value={category}
              onChange={e => setCategory(e.target.value)}
              className="w-full px-3 min-h-[44px] text-base sm:text-sm border border-slate-200 rounded-xl bg-white"
            >
              <option value="All">All Categories</option>
              {JOB_CATEGORIES.map(c => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Job Type */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Job Type</label>
            <select
              value={jobType}
              onChange={e => setJobType(e.target.value)}
              className="w-full px-3 min-h-[44px] text-base sm:text-sm border border-slate-200 rounded-xl bg-white"
            >
              <option value="All">All Job Types</option>
              <option value="Full Time">Full Time</option>
              <option value="Part Time">Part Time</option>
              <option value="Internship">Internship</option>
              <option value="Contract">Contract</option>
            </select>
          </div>

          {/* Work Mode */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Work Mode</label>
            <select
              value={workMode}
              onChange={e => setWorkMode(e.target.value)}
              className="w-full px-3 min-h-[44px] text-base sm:text-sm border border-slate-200 rounded-xl bg-white"
            >
              <option value="All">All Modes</option>
              <option value="Office">Office</option>
              <option value="Hybrid">Hybrid</option>
              <option value="Remote">Remote</option>
            </select>
          </div>

          {/* Minimum Salary Slider */}
          <div className="pt-1">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-2">
              <span>Min Monthly Salary</span>
              <span className="text-blue-600 font-bold">
                {minSalary > 0 ? `₹${minSalary.toLocaleString('en-IN')}` : 'Any'}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="80000"
              step="5000"
              value={minSalary}
              onChange={e => setMinSalary(Number(e.target.value))}
              className="w-full h-2 accent-blue-600 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-400 mt-1.5">
              <span>₹0</span>
              <span>₹40k</span>
              <span>₹80k+</span>
            </div>
          </div>

          {/* Experience */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Experience Level</label>
            <select
              value={experience}
              onChange={e => setExperience(Number(e.target.value))}
              className="w-full px-3 min-h-[44px] text-base sm:text-sm border border-slate-200 rounded-xl bg-white"
            >
              <option value={0}>Any Experience / Fresher</option>
              <option value={1}>1+ Years Experience</option>
              <option value={3}>3+ Years Experience</option>
              <option value={5}>5+ Years Experience</option>
            </select>
          </div>
        </div>
      </MobileDrawer>
    </div>
  );
};
