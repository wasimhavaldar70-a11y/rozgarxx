'use client';

import React, { useState, useEffect } from 'react';
import {
  Building2,
  MapPin,
  CheckCircle,
  Users,
  Search,
  ArrowRight,
  Lock,
  ShieldCheck
} from 'lucide-react';
import { db } from '../../services/db';
import { Company, Job } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  hasUnlockedCompanyAccess,
  maskCompanyForViewer,
  PAYWALL_UNLOCK_MESSAGE
} from '../../lib/jobAccess';

interface CompaniesPageProps {
  onSelectCompany: (company: Company) => void;
  onViewJobsForCompany: (companyName: string) => void;
  jobs?: Job[];
  onRequestUnlock?: () => void;
}

export const CompaniesPage: React.FC<CompaniesPageProps> = ({
  onViewJobsForCompany,
  jobs = [],
  onRequestUnlock
}) => {
  const { user, isLoggedIn, candidateProfile } = useAuth();
  const hasAccess = hasUnlockedCompanyAccess({ isLoggedIn, role: user?.role, candidateProfile });

  const [search, setSearch] = useState('');
  const [companies, setCompanies] = useState<Company[]>(() =>
    db.getCompanies().map((c, idx) => maskCompanyForViewer(c, hasAccess, idx))
  );

  useEffect(() => {
    let active = true;
    const loadCompanies = async () => {
      try {
        let token = '';
        if (supabase && isLoggedIn) {
          const { data } = await supabase.auth.getSession();
          token = data?.session?.access_token || '';
        }
        const res = await fetch('/api/companies', {
          headers: token ? { Authorization: `Bearer ${token}` } : {}
        });
        const data = await res.json();
        if (active && res.ok && data.success && Array.isArray(data.companies)) {
          setCompanies(
            data.companies.map((c: Company, idx: number) =>
              maskCompanyForViewer(c, Boolean(data.accessUnlocked) && hasAccess, idx)
            )
          );
          return;
        }
      } catch {
        // fallback cleanly with strict client masking
      }
      if (active) {
        setCompanies(db.getCompanies().map((c, idx) => maskCompanyForViewer(c, hasAccess, idx)));
      }
    };
    loadCompanies();
    return () => {
      active = false;
    };
  }, [isLoggedIn, user?.id, user?.role, candidateProfile?.registrationFeePaid, hasAccess]);

  const filteredCompanies = companies.filter(
    c =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.industry.toLowerCase().includes(search.toLowerCase()) ||
      (hasAccess && c.district.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="bg-slate-50 min-h-screen py-8 sm:py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="max-w-3xl mb-6 sm:mb-8">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-semibold mb-2">
            <Building2 className="w-3.5 h-3.5 shrink-0" />
            <span>Maharashtra Employer Directory</span>
          </div>
          <h1 className="text-[24px] sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight">
            Verified Companies &amp; Industrial Employers
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Browse registered businesses, MIDC units, and tech firms actively hiring across 36 districts of Maharashtra.
          </p>
        </div>

        {!hasAccess && (
          <div className="mb-6 bg-gradient-to-r from-amber-50 to-indigo-50 border border-amber-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">Employer Identities &amp; Contacts Protected</p>
                <p className="text-xs text-slate-700 mt-0.5">{PAYWALL_UNLOCK_MESSAGE}</p>
              </div>
            </div>
            {onRequestUnlock && (
              <button
                type="button"
                onClick={onRequestUnlock}
                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 shrink-0"
              >
                <ShieldCheck className="w-4 h-4" />
                Unlock for ₹234.82 (Incl. 18% GST)
              </button>
            )}
          </div>
        )}

        {/* Search */}
        <div className="bg-white px-3.5 py-2 rounded-2xl border border-slate-200 shadow-xs mb-6 sm:mb-8 max-w-xl flex items-center gap-2.5 min-h-[48px]">
          <Search className="w-5 h-5 text-slate-400 shrink-0" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            aria-label="Search companies by name, industry, or district"
            placeholder="Search company, industry, or district..."
            className="w-full text-base sm:text-sm py-1.5 border-none focus:outline-hidden text-slate-800 placeholder:text-slate-400 bg-transparent min-w-0"
          />
        </div>

        {/* Companies Grid or Empty State */}
        {filteredCompanies.length === 0 ? (
          <div className="py-14 px-6 text-center bg-white rounded-2xl border border-slate-200">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3.5 border border-blue-100">
              <Building2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-800">
              No registered companies yet
            </h3>
            <p className="text-xs text-slate-500 mt-1.5 max-w-md mx-auto leading-relaxed">
              Employers across Maharashtra can register their business, post vacancies, and hire verified local talent. New registered companies will appear here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredCompanies.map(company => {
              const sourceJobs = jobs.length > 0 ? jobs : db.getJobs();
              const companyJobs = hasAccess
                ? sourceJobs.filter(j => j.companyId === company.id || j.companyName.toLowerCase() === company.name.toLowerCase())
                : [];
              return (
                <div
                  key={company.id}
                  className="bg-white p-5 rounded-2xl border border-slate-200 hover:border-slate-300 hover:shadow-sm transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start gap-3.5 mb-3">
                      <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden">
                        {hasAccess && company.logoUrl ? (
                          <img
                            src={company.logoUrl}
                            alt={company.name}
                            className="w-full h-full object-cover"
                          />
                        ) : !hasAccess ? (
                          <Lock className="w-5 h-5 text-amber-600" />
                        ) : (
                          <Building2 className="w-6 h-6 text-slate-400" />
                        )}
                      </div>

                      <div className="flex-1 truncate">
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-bold text-slate-900 text-sm truncate">
                            {company.name}
                          </h3>
                          {company.verificationStatus === 'Verified' && (
                            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          {company.industry}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed mb-4">
                      {company.about}
                    </p>

                    <div className="space-y-1.5 text-xs text-slate-500 mb-4">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>
                          {hasAccess
                            ? `${company.city ? `${company.city}, ` : ''}${company.district}`
                            : 'Location Protected — Register to Unlock'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{company.companySize || '20-100 Employees'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    {hasAccess ? (
                      <>
                        <span className="text-xs font-semibold text-blue-600">
                          {companyJobs.length} Active {companyJobs.length === 1 ? 'Job' : 'Jobs'}
                        </span>
                        <button
                          type="button"
                          onClick={() => onViewJobsForCompany(company.name)}
                          className="inline-flex items-center gap-1 min-h-[40px] px-2 text-xs font-semibold text-slate-700 hover:text-blue-600 whitespace-nowrap cursor-pointer"
                        >
                          <span>View Openings</span>
                          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="text-xs font-semibold text-amber-700 inline-flex items-center gap-1">
                          <Lock className="w-3.5 h-3.5" /> Details Locked
                        </span>
                        <button
                          type="button"
                          onClick={() => onRequestUnlock?.()}
                          className="inline-flex items-center gap-1 min-h-[40px] px-2 text-xs font-bold text-indigo-600 hover:text-indigo-700 whitespace-nowrap cursor-pointer"
                        >
                          <span>Unlock Profile</span>
                          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
