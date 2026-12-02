'use client';

import { tx } from '../../i18n/tx';
import React from 'react';
import { motion } from 'motion/react';
import { MapPin, Mail, Phone, ArrowUpRight, ArrowUp } from 'lucide-react';
import { MAHARASHTRA_DISTRICTS } from '../../data/maharashtra';
import { useAuth } from '../../context/AuthContext';
import { SUPPORT_EMAIL, SUPPORT_PHONE_DISPLAY, SUPPORT_HOURS } from '../../lib/legalConstants';

interface FooterProps {
  onNavigate: (view: string, payload?: unknown) => void;
  onOpenAuth: (mode?: 'login' | 'register_candidate' | 'register_employer') => void;
}

interface FooterLink {
  label: string;
  onClick: () => void;
  tag?: string;
  highlight?: boolean;
}

const LinkColumn: React.FC<{ title: string; links: FooterLink[] }> = ({ title, links }) => (
  <div>
    <h4 className="text-white text-sm font-semibold">{title}</h4>
    <ul className="mt-4 space-y-1">
      {links.map(link => (
        <li key={link.label}>
          <button
            type="button"
            onClick={link.onClick}
            className={`group inline-flex items-center gap-1.5 py-1.5 text-left text-sm transition-colors cursor-pointer ${
              link.highlight ? 'text-white font-medium' : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>{tx(link.label)}</span>
            {link.tag && (
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-gradient-hero text-white">{tx(link.tag)}</span>
            )}
            <ArrowUpRight className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
          </button>
        </li>
      ))}
    </ul>
  </div>
);

export const Footer: React.FC<FooterProps> = ({ onNavigate, onOpenAuth }) => {
  const { isLoggedIn, user } = useAuth();
  const isCandidateSignedIn = Boolean(isLoggedIn && user?.role === 'candidate');
  const popularDistricts = MAHARASHTRA_DISTRICTS.slice(0, 12);

  const seekerLinks: FooterLink[] = [
    { label: tx("Browse jobs"), onClick: () => onNavigate('find-jobs') },
    { label: tx("Verified companies"), onClick: () => onNavigate('companies') },
    { label: tx("Resume builder"), onClick: () => onNavigate('resume-builder'), tag: 'Free' },
    { label: tx("Career advice"), onClick: () => onNavigate('career-advice') },
    ...(isLoggedIn ? [] : [{ label: tx("Create free profile"), onClick: () => onOpenAuth('register_candidate'), highlight: true }])
  ];

  const secondColumn: { title: string; links: FooterLink[] } = isCandidateSignedIn
    ? {
        title: tx("Your workspace"),
        links: [
          { label: tx("Dashboard"), onClick: () => onNavigate('candidate-dashboard'), highlight: true },
          { label: tx("My applications"), onClick: () => onNavigate('candidate-applications') },
          { label: tx("Resume builder"), onClick: () => onNavigate('resume-builder') }
        ]
      }
    : {
        title: tx("Employers"),
        links: [
          { label: tx("Post a job"), onClick: () => onOpenAuth('register_employer'), tag: '1 free post', highlight: true },
          { label: tx("Subscription packages"), onClick: () => onNavigate('employer-plans') },
          { label: tx("Recruitment assistance"), onClick: () => onNavigate('recruitment-services') }
        ]
      };

  const supportLinks: FooterLink[] = [
    { label: tx("Contact us"), onClick: () => onNavigate('contact-us') },
    { label: tx("Grievance redressal"), onClick: () => onNavigate('grievance-redressal') },
    { label: tx("Refund policy"), onClick: () => onNavigate('refund-policy') }
  ];

  const legalLinks: { label: string; onClick: () => void }[] = [
    { label: tx("Privacy"), onClick: () => onNavigate('privacy-policy') },
    { label: tx("Terms"), onClick: () => onNavigate('terms-conditions') },
    { label: tx("Candidate rules"), onClick: () => onNavigate('job-seeker-agreement') },
    { label: tx("Employer agreement"), onClick: () => onNavigate('employer-agreement') },
    { label: tx("Disclaimer"), onClick: () => onNavigate('disclaimer') },
    { label: tx("Cookie policy"), onClick: () => onNavigate('cookie-policy') },
    {
      label: tx("Cookie preferences"),
      onClick: () => {
        if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('mahajobs:open-cookie-settings'));
      }
    }
  ];

  const contacts = [
    { icon: Mail, label: SUPPORT_EMAIL, sub: tx("Email support"), href: `mailto:${SUPPORT_EMAIL}` },
    { icon: Phone, label: SUPPORT_PHONE_DISPLAY, sub: SUPPORT_HOURS, href: `tel:${SUPPORT_PHONE_DISPLAY.replace(/\s/g, '')}` },
    { icon: MapPin, label: tx("Peth Vadgaon, Kolhapur"), sub: tx("Maharashtra, India") }
  ];

  return (
    <footer className="relative overflow-hidden isolate bg-ink text-slate-400 pb-[env(safe-area-inset-bottom)]">
      {/* Gradient hairline + soft glows */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-gradient-hero" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 pointer-events-none">
        <div className="hero-mesh w-[460px] h-[460px] -top-64 left-[10%] bg-[#1f5eff] opacity-30" />
        <div className="hero-mesh w-[420px] h-[420px] top-[35%] right-[5%] bg-[#ec4899] opacity-20" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 sm:pt-20">
        {/* Brand row */}
        <div className="grid lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5">
            <div className="flex items-center gap-2.5 text-white">
              <div aria-hidden="true" className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shrink-0">
                <svg viewBox="0 0 24 24" className="w-5 h-5 text-ink" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 8l8-4 8 4" />
                  <path d="M4 13l8-4 8 4" />
                  <path d="M4 18l8-4 8 4" />
                </svg>
              </div>
              <span className="text-2xl font-semibold tracking-tight">
                Rozgar<span className="text-gradient-hero">X</span>
              </span>
            </div>
            <p className="mt-5 text-2xl sm:text-[28px] font-light text-white leading-snug max-w-md">{tx("Jobs close to home, in every district of")}{' '}<span className="font-semibold">{tx("Maharashtra.")}</span>
            </p>
            <p className="mt-2 text-sm text-slate-400">तुमच्या जिल्ह्यात, तुमच्यासाठी नोकरी.</p>
          </div>

          <div className="lg:col-span-7 grid sm:grid-cols-3 gap-3">
            {contacts.map(c => {
              const Icon = c.icon;
              const inner = (
                <>
                  <span className="w-10 h-10 shrink-0 rounded-xl bg-white/[0.06] border border-white/10 flex items-center justify-center text-white group-hover:bg-gradient-hero group-hover:border-transparent transition-colors">
                    <Icon className="w-[18px] h-[18px]" />
                  </span>
                  <span className="min-w-0 sm:block">
                    <span className="sm:mt-4 block text-sm font-medium text-white break-all">{tx(c.label)}</span>
                    <span className="mt-0.5 block text-xs text-slate-400">{tx(c.sub)}</span>
                  </span>
                </>
              );
              return c.href ? (
                <a
                  key={c.label}
                  href={c.href}
                  className="group flex items-center gap-3 sm:block rounded-[20px] bg-white/[0.03] border border-white/10 hover:border-white/25 p-4 sm:p-5 transition-colors"
                >
                  {inner}
                </a>
              ) : (
                <div key={c.label} className="group flex items-center gap-3 sm:block rounded-[20px] bg-white/[0.03] border border-white/10 p-4 sm:p-5">
                  {inner}
                </div>
              );
            })}
          </div>
        </div>

        {/* Links */}
        <div className="mt-14 pt-12 border-t border-white/10 grid grid-cols-2 lg:grid-cols-12 gap-x-6 gap-y-10">
          <div className="lg:col-span-2">
            <LinkColumn title={tx("Job seekers")} links={seekerLinks} />
          </div>
          <div className="lg:col-span-3">
            <LinkColumn title={secondColumn.title} links={secondColumn.links} />
          </div>
          <div className="lg:col-span-2">
            <LinkColumn title={tx("Support")} links={supportLinks} />
          </div>
          <div className="col-span-2 lg:col-span-5">
            <div className="flex items-baseline justify-between gap-3">
              <h4 className="text-white text-sm font-semibold">{tx("Jobs by district")}</h4>
              <button
                type="button"
                onClick={() => onNavigate('find-jobs')}
                className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
              >{tx("All 36 districts")}<ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {popularDistricts.map(d => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onNavigate('find-jobs', { district: d.name })}
                  title={`${d.name} (${d.marathiName})`}
                  className="px-3.5 py-2 rounded-full border border-white/10 bg-white/[0.03] text-[13px] text-slate-300 hover:text-ink hover:bg-white hover:border-white transition-colors cursor-pointer"
                >
                  {d.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Giant wordmark */}
      <div aria-hidden="true" className="relative mt-14 sm:mt-16 select-none pointer-events-none overflow-hidden">
        <motion.p
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          className="text-center font-semibold tracking-tighter leading-[0.8] text-[25vw] lg:text-[300px] bg-gradient-to-b from-white/[0.14] to-white/0 bg-clip-text text-transparent translate-y-[18%]"
        >
          RozgarX
        </motion.p>
      </div>

      {/* Bottom bar */}
      <div className="relative border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col-reverse lg:flex-row lg:items-center justify-between gap-4">
          <p className="text-xs text-slate-500">© {new Date().getFullYear()}{' '}{tx("RozgarX. Peth Vadgaon, Kolhapur, Maharashtra.")}</p>
          <div className="flex items-center gap-4">
            <nav aria-label={tx("Legal")} className="flex flex-wrap gap-x-4 gap-y-2">
              {legalLinks.map(l => (
                <button
                  key={l.label}
                  type="button"
                  onClick={l.onClick}
                  className="text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  {tx(l.label)}
                </button>
              ))}
            </nav>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              aria-label={tx("Back to top")}
              className="hidden sm:flex w-10 h-10 shrink-0 rounded-full bg-white text-ink items-center justify-center hover:-translate-y-0.5 transition-transform cursor-pointer"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
