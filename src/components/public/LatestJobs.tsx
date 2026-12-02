'use client';

import React from 'react';
import { motion } from 'motion/react';
import { Briefcase, ArrowRight, CheckCircle } from 'lucide-react';
import { Job } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { JobCard, JobCardSkeleton } from '../common/JobCard';

interface LatestJobsProps {
  jobs: Job[];
  onSelectJob: (job: Job) => void;
  onApplyJob: (job: Job) => void;
  onViewAllJobs: () => void;
  onRequestUnlock?: () => void;
  onStartHRChat?: (job: Job) => void;
  isLoading?: boolean;
}

export const LatestJobs: React.FC<LatestJobsProps> = ({
  jobs,
  onSelectJob,
  onApplyJob,
  onViewAllJobs,
  onRequestUnlock,
  onStartHRChat,
  isLoading = false
}) => {
  const { t } = useLanguage();

  return (
    <section className="py-14 sm:py-20 bg-paper">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-6 sm:mb-8 gap-3">
          <div>
            <h2 className="text-3xl sm:text-[44px] font-light text-ink leading-tight tracking-tight">
              Explore <span className="font-semibold">jobs</span>
            </h2>
            <p className="text-sm text-slate-500 mt-2 max-w-md">
              Posted directly by KYC-checked employers. Applying is free.
            </p>
          </div>
          <button
            type="button"
            onClick={onViewAllJobs}
            className="self-start sm:self-auto min-h-[44px] px-5 inline-flex items-center gap-1.5 text-sm font-medium text-ink rounded-full border border-slate-300 hover:border-ink bg-white whitespace-nowrap cursor-pointer transition-colors"
          >
            <span>View all jobs</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </div>

        {/* Jobs List / Cards */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 3 }).map((_, i) => (
              <JobCardSkeleton key={i} />
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <div className="py-14 px-6 text-center bg-slate-50 rounded-2xl border border-slate-200">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3.5 border border-blue-100">
              <Briefcase className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold text-slate-800">
              No active job vacancies at the moment
            </h3>
            <p className="text-xs text-slate-500 mt-1.5 max-w-md mx-auto leading-relaxed">
              Employers can register and post verified openings across all 36 Maharashtra districts. Fresh vacancies will appear here once approved.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {jobs.slice(0, 6).map((job, i) => (
              <motion.div
                key={job.id}
                initial={{ opacity: 0, y: 28 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ type: 'spring', stiffness: 260, damping: 26, delay: (i % 3) * 0.08 }}
                className="h-full"
              >
                <JobCard
                  job={job}
                  onSelectJob={onSelectJob}
                  onApplyJob={onApplyJob}
                  onRequestUnlock={onRequestUnlock}
                  onStartHRChat={onStartHRChat}
                />
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
