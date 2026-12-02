'use client';

import { tx } from '../../i18n/tx';
import React from 'react';
import { PageHero } from '../common/PageHero';
import {
  FileText,
  CheckCircle2,
  HelpCircle,
  TrendingUp,
  Sparkles,
  BookOpen,
  ArrowRight
} from 'lucide-react';

interface CareerAdvicePageProps {
  onOpenResumeBuilder: () => void;
  onExploreJobs: () => void;
}

export const CareerAdvicePage: React.FC<CareerAdvicePageProps> = ({
  onOpenResumeBuilder,
  onExploreJobs
}) => {
  const articles = [
    {
      title: tx("How to Build a High-Impact Resume for Maharashtra IT & MIDC Employers"),
      category: 'Resume Building',
      readTime: '4 min read',
      excerpt:
        'Key formatting tips, essential technical skills formatting, and how to structure your projects so recruiters in Pune, Hinjewadi, and Rabale notice you immediately.'
    },
    {
      title: tx("Top 10 Interview Questions Asked in Maharashtra Manufacturing & Engineering Units"),
      category: 'Interview Preparation',
      readTime: '6 min read',
      excerpt:
        'A comprehensive guide for CNC machinists, quality inspectors, tool room specialists, and maintenance engineers entering Kolhapur, Chakan, and Waluj MIDCs.'
    },
    {
      title: tx("Cracking the Accounts & GST Executive Interview: Tally Prime & GSTR Rules"),
      category: 'Finance & Accounts',
      readTime: '5 min read',
      excerpt:
        'Real-world test scenarios on GST reconciliation, 3B filings, TDS deductions, and practical questions frequently asked by cooperative banks and SMEs.'
    },
    {
      title: tx("Freshers Guide: Finding Your First Full-Time Job in Maharashtra Without Experience"),
      category: 'Career Starter',
      readTime: '5 min read',
      excerpt:
        'How to convert college projects, ITI diplomas, and freelance assignments into proven work experience that employers value.'
    }
  ];

  return (
    <div className="bg-paper min-h-screen pb-10">
      <PageHero
        eyebrow={
          <>
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>{tx("Career advice")}</span>
          </>
        }
        title={tx("Get ready for your next")}
        highlight={tx("interview")}
        subtitle={tx("Practical guidance for the Maharashtra job market: resumes, interviews and your first job.")}
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10">

        {/* Resume Builder Banner */}
        <div className="relative overflow-hidden isolate rounded-[28px] text-white p-6 sm:p-10 mb-8 sm:mb-12 shadow-[0_30px_70px_-30px_rgba(124,58,237,0.7)] bg-gradient-banner">
          {/* soft glows */}
          <div aria-hidden="true" className="absolute inset-0 -z-10 pointer-events-none">
            <div className="hero-mesh animate-blob-a w-[320px] h-[320px] -top-32 -left-20 bg-[#60a5fa] opacity-50" />
            <div className="hero-mesh animate-blob-b w-[300px] h-[300px] -bottom-36 right-[20%] bg-[#fb923c] opacity-45" />
            <div
              className="absolute inset-0 opacity-[0.12]"
              style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,0.7) 1px, transparent 1px)', backgroundSize: '20px 20px' }}
            />
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 sm:gap-8">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25 backdrop-blur text-xs font-medium">
                <Sparkles className="w-3.5 h-3.5" />{tx("Built-in tool")}</span>
              <h2 className="mt-3 text-2xl sm:text-[34px] font-light leading-tight tracking-tight">{tx("Create your")}{' '}<span className="font-semibold">{tx("professional resume")}</span>{' '}{tx("online")}</h2>
              <p className="mt-2 text-sm sm:text-base text-white/85 leading-relaxed">{tx("No formatted PDF resume? Build one from your profile in minutes and download a clean, ATS-friendly CV.")}</p>
            </div>

            <div className="flex items-center gap-5 shrink-0">
              {/* mini CV illustration */}
              <div aria-hidden="true" className="hidden lg:block w-28 rotate-[-6deg] rounded-xl bg-white/95 p-3 shadow-2xl">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-gradient-hero" />
                  <span className="flex-1 space-y-1">
                    <span className="block h-1.5 rounded bg-slate-800 w-3/4" />
                    <span className="block h-1 rounded bg-slate-300 w-1/2" />
                  </span>
                </div>
                <span className="mt-3 block h-1 rounded bg-slate-200" />
                <span className="mt-1.5 block h-1 rounded bg-slate-200 w-5/6" />
                <span className="mt-1.5 block h-1 rounded bg-slate-200 w-4/6" />
                <span className="mt-3 block h-1.5 rounded bg-gradient-hero w-1/2" />
                <span className="mt-1.5 block h-1 rounded bg-slate-200" />
                <span className="mt-1.5 block h-1 rounded bg-slate-200 w-3/4" />
              </div>

              <button
                type="button"
                onClick={onOpenResumeBuilder}
                className="group w-full md:w-auto inline-flex items-center justify-center gap-2 px-7 min-h-[50px] bg-white hover:bg-slate-50 rounded-full shadow-lg font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer"
              >
                <span className="text-gradient-hero">{tx("Open resume builder")}</span>
                <ArrowRight className="w-4 h-4 text-[#db2777] group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>
        </div>

        {/* Articles Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
          {articles.map((art, idx) => (
            <div
              key={idx}
              className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 hover:border-slate-300 transition-all flex flex-col justify-between min-w-0"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-slate-400 mb-2 gap-2">
                  <span className="font-semibold text-blue-600">{art.category}</span>
                  <span className="whitespace-nowrap">{art.readTime}</span>
                </div>
                <h3 className="text-base sm:text-lg font-semibold text-slate-900 leading-snug hover:text-blue-600 cursor-pointer transition-colors">
                  {tx(art.title)}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                  {art.excerpt}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400">{tx("Maharashtra Youth Employment Advisory")}</span>
                <button
                  type="button"
                  onClick={onExploreJobs}
                  className="min-h-[40px] text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >{tx("Find Matching Jobs")}<ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
