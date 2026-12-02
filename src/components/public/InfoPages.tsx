'use client';

import React from 'react';
import { Mail, Phone, MapPin, Shield, Scale, Clock } from 'lucide-react';
import { LegalHubPage, LegalDocId } from './LegalHubPage';
import { PageHero } from '../common/PageHero';

export { LegalHubPage };

export const TermsConditionsPage: React.FC<{ onNavigate?: (view: string) => void }> = ({ onNavigate }) => (
  <LegalHubPage initialDoc="terms" onNavigate={onNavigate} />
);

export const PrivacyPolicyPage: React.FC<{ onNavigate?: (view: string) => void }> = ({ onNavigate }) => (
  <LegalHubPage initialDoc="privacy" onNavigate={onNavigate} />
);

export const JobSeekerAgreementPage: React.FC<{ onNavigate?: (view: string) => void }> = ({ onNavigate }) => (
  <LegalHubPage initialDoc="job-seeker" onNavigate={onNavigate} />
);

export const EmployerAgreementPage: React.FC<{ onNavigate?: (view: string) => void }> = ({ onNavigate }) => (
  <LegalHubPage initialDoc="employer" onNavigate={onNavigate} />
);

export const RefundPolicyPage: React.FC<{ onNavigate?: (view: string) => void }> = ({ onNavigate }) => (
  <LegalHubPage initialDoc="refund" onNavigate={onNavigate} />
);

export const DisclaimerPage: React.FC<{ onNavigate?: (view: string) => void }> = ({ onNavigate }) => (
  <LegalHubPage initialDoc="disclaimer" onNavigate={onNavigate} />
);

export const CookiePolicyPage: React.FC<{ onNavigate?: (view: string) => void }> = ({ onNavigate }) => (
  <LegalHubPage initialDoc="cookies" onNavigate={onNavigate} />
);

export const GrievanceRedressalPage: React.FC<{ onNavigate?: (view: string) => void }> = ({ onNavigate }) => (
  <LegalHubPage initialDoc="grievance" onNavigate={onNavigate} />
);

export const ContactUsPage: React.FC<{ onNavigate?: (view: string) => void }> = ({ onNavigate }) => (
  <div className="bg-paper min-h-screen pb-12">
    <PageHero
      title="We're here to"
      highlight="help"
      subtitle="Support for job seekers, verified employers and hiring partners across Maharashtra."
      overlap
    />
    <div className="px-4 sm:px-6 -mt-10 relative">
    <div className="max-w-4xl mx-auto bg-white p-6 sm:p-10 rounded-[28px] border border-line shadow-[0_24px_60px_-28px_rgba(15,23,42,0.35)] space-y-8">

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-5 bg-paper rounded-2xl border border-line space-y-2 text-xs">
          <span className="w-11 h-11 rounded-xl bg-gradient-hero text-white flex items-center justify-center"><Phone className="w-5 h-5" /></span>
          <h3 className="font-semibold text-slate-900 text-sm">Toll-Free Helpline</h3>
          <p className="text-slate-700 font-semibold text-sm">1800 220 555</p>
          <p className="text-slate-500 text-[11px]">Mon–Sat, 9:00 AM – 6:00 PM IST</p>
        </div>

        <div className="p-5 bg-paper rounded-2xl border border-line space-y-2 text-xs">
          <span className="w-11 h-11 rounded-xl bg-gradient-hero text-white flex items-center justify-center"><Mail className="w-5 h-5" /></span>
          <h3 className="font-semibold text-slate-900 text-sm">Email Support</h3>
          <p className="text-blue-600 tabular-nums text-xs">support@rozgarx.com</p>
          <p className="text-slate-500 text-[11px]">Priority resolution in 24–48 hours</p>
        </div>

        <div className="p-5 bg-paper rounded-2xl border border-line space-y-2 text-xs">
          <span className="w-11 h-11 rounded-xl bg-gradient-hero text-white flex items-center justify-center"><MapPin className="w-5 h-5" /></span>
          <h3 className="font-semibold text-slate-900 text-sm">Business Operations</h3>
          <p className="text-slate-700 font-medium">RozgarX Platform Office</p>
          <p className="text-slate-500 text-[11px]">
            Main Road, Peth Vadgaon, Kolhapur District, Maharashtra 416112, India
          </p>
        </div>
      </div>

      {/* Grievance Officer Quick Banner */}
      <div className="p-5 bg-purple-50/70 rounded-xl border border-purple-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Scale className="w-6 h-6 text-purple-700 shrink-0" />
          <div>
            <h4 className="text-sm font-semibold text-purple-950">Statutory Grievance Redressal (7-Day SLA)</h4>
            <p className="text-xs text-purple-800">
              Appointed Officer: Wasim Havaldar • Email: grievance@rozgarx.com • Peth Vadgaon, Kolhapur
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate ? onNavigate('grievance-redressal') : (window.location.href = '/grievance-redressal')}
          className="w-full sm:w-auto shrink-0 px-4 min-h-[44px] bg-purple-700 hover:bg-purple-800 text-white text-xs font-semibold rounded-xl transition-colors flex items-center justify-center whitespace-nowrap cursor-pointer"
        >
          View Grievance Policy →
        </button>
      </div>
    </div>
    </div>
  </div>
);
