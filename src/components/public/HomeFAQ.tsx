'use client';

import { tx } from '../../i18n/tx';
import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Plus, Mail, Phone, UserRound, Building2, ShieldCheck } from 'lucide-react';
import { SUPPORT_EMAIL, SUPPORT_PHONE_DISPLAY, SUPPORT_HOURS } from '../../lib/legalConstants';

type FaqGroup = 'seekers' | 'employers' | 'safety';

interface FaqItem {
  q: string;
  a: string;
}

const GROUPS: { id: FaqGroup; label: string; icon: React.ElementType }[] = [
  { id: 'seekers', label: 'Job seekers', icon: UserRound },
  { id: 'employers', label: 'Employers', icon: Building2 },
  { id: 'safety', label: 'Payments & safety', icon: ShieldCheck }
];

const FAQS: Record<FaqGroup, FaqItem[]> = {
  seekers: [
    {
      q: 'Is RozgarX really free for job seekers?',
      a: 'Yes. Searching jobs, seeing employer details, chatting with HR and applying are all free once you create a free account. Nobody can charge you to apply for a job here.'
    },
    {
      q: 'Do I need an account to see jobs?',
      a: 'You can browse every job without an account. To see the employer name and exact location, chat with HR or apply, create a free account. It only takes a minute.'
    },
    {
      q: 'How do I talk to the HR of a company?',
      a: 'Tap “Chat with HR” on any job. Your messages stay inside RozgarX, so your phone number stays private until you choose to share it. Some employers also list a phone or WhatsApp number on the job details.'
    },
    {
      q: 'Can I use RozgarX in Marathi or Hindi?',
      a: 'Yes. Switch between English, मराठी and हिंदी from the language button at the top of the page, at any time.'
    },
    {
      q: 'Can I make a resume on RozgarX?',
      a: 'Yes. The Resume Builder on the Career Advice page lets you build a clean CV and download it as a PDF for free.'
    }
  ],
  employers: [
    {
      q: 'How do I post a job?',
      a: 'Register as an employer, complete company KYC in your dashboard, then click “Post Job”. Fill in the role, salary and district, and submit.'
    },
    {
      q: 'What documents do I need for KYC?',
      a: 'Any one of these: a valid GSTIN, a Udyam registration certificate, or an official company email address (not Gmail, Yahoo and similar). This keeps fake recruiters off the platform.'
    },
    {
      q: 'When does my job go live?',
      a: 'Every new job is reviewed by the RozgarX team before it appears to candidates. Once approved, it shows up in search and on the home page.'
    },
    {
      q: 'Do I have to show my phone number?',
      a: 'No. When posting a job you can switch off “Show my phone & WhatsApp to candidates”. Candidates can still reach you through Chat with HR.'
    }
  ],
  safety: [
    {
      q: 'What is the optional ₹199 Career Toolkit?',
      a: 'It is a one-year pack of extra digital tools: a Verified Profile Badge, saving your resume to your profile, GST invoices, and 120 RozgarX Credits for career tools like an ATS score check, AI resume review, resume translation and mock interview practice. It costs ₹199 + 18% GST. It is completely optional and does not guarantee a job or affect your chances.'
    },
    {
      q: 'What are RozgarX Credits?',
      a: 'Credits pay for career tools inside RozgarX, such as the ATS score check or AI resume review. Every new account gets 20 free credits and the Career Toolkit adds 120. Credits have no cash value, cannot be transferred or withdrawn, and are never needed to apply for jobs or chat with HR.'
    },
    {
      q: 'Will a company ever ask me for money?',
      a: 'It should not. Genuine employers never charge candidates for a job, interview or offer letter. If anyone asks you to pay, do not pay, and report it to us right away.'
    },
    {
      q: 'Is my personal data safe?',
      a: 'Your phone number is not shown to employers through chat, and only verified employers can post jobs. Read our Privacy Policy for the full details of what we store and why.'
    },
    {
      q: 'How do I get a refund or raise a complaint?',
      a: `Email ${SUPPORT_EMAIL} or call ${SUPPORT_PHONE_DISPLAY} (${SUPPORT_HOURS}). Duplicate or failed payments are refunded as per our Refund Policy.`
    }
  ]
};

export const HomeFAQ: React.FC = () => {
  const [group, setGroup] = useState<FaqGroup>('seekers');
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const items = FAQS[group];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: Object.values(FAQS)
      .flat()
      .map(item => ({ '@type': 'Question', name: item.q, acceptedAnswer: { '@type': 'Answer', text: item.a } }))
  };

  return (
    <section id="faq" className="py-16 sm:py-24 bg-paper">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 lg:gap-14">
        {/* Left: heading, group switch, help card */}
        <div className="lg:col-span-5 lg:sticky lg:top-28 self-start">
          <h2 className="text-3xl sm:text-[44px] font-light text-ink leading-tight tracking-tight">{tx("Got questions?")}<br />
            <span className="font-semibold">{tx("We have answers.")}</span>
          </h2>
          <p className="mt-3 text-sm text-slate-500 max-w-sm">{tx("Straight answers about jobs, fees and safety. Pick who you are to see the questions that matter to you.")}</p>

          <div className="mt-7 inline-flex flex-wrap gap-1.5 p-1.5 rounded-[24px] sm:rounded-full bg-white border border-line" role="tablist" aria-label={tx("FAQ topics")}>
            {GROUPS.map(g => {
              const Icon = g.icon;
              const active = g.id === group;
              return (
                <button
                  key={g.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setGroup(g.id);
                    setOpenIndex(0);
                  }}
                  className={`relative min-h-[40px] px-4 rounded-full text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    active ? 'text-white' : 'text-slate-600 hover:text-ink'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="faq-group-pill"
                      className="absolute inset-0 rounded-full bg-gradient-hero"
                      transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                    />
                  )}
                  <Icon className="relative w-4 h-4" />
                  <span className="relative">{tx(g.label)}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden lg:block mt-10 relative overflow-hidden isolate rounded-[26px] bg-ink text-white p-7">
            <div aria-hidden="true" className="hero-mesh animate-blob-a w-[260px] h-[260px] -top-24 -right-20 bg-[#a855f7] opacity-60 -z-10" />
            <div aria-hidden="true" className="hero-mesh animate-blob-b w-[220px] h-[220px] -bottom-24 -left-16 bg-[#1f5eff] opacity-60 -z-10" />
            <p className="text-lg font-semibold">{tx("Still stuck?")}</p>
            <p className="mt-1 text-sm text-white/65">{tx("Talk to the RozgarX support team directly.")}</p>
            <div className="mt-5 space-y-2.5 text-sm">
              <a href={`mailto:${SUPPORT_EMAIL}`} className="flex items-center gap-2.5 hover:text-white/80">
                <Mail className="w-4 h-4 text-white/60" />
                {SUPPORT_EMAIL}
              </a>
              <a href={`tel:${SUPPORT_PHONE_DISPLAY.replace(/\s/g, '')}`} className="flex items-center gap-2.5 hover:text-white/80">
                <Phone className="w-4 h-4 text-white/60" />
                {SUPPORT_PHONE_DISPLAY}
                <span className="text-white/45 text-xs">{SUPPORT_HOURS}</span>
              </a>
            </div>
          </div>
        </div>

        {/* Right: accordion */}
        <div className="lg:col-span-7">
          <AnimatePresence mode="wait">
            <motion.ul
              key={group}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="space-y-3"
              role="list"
            >
              {items.map((item, i) => {
                const open = openIndex === i;
                const panelId = `faq-${group}-${i}`;
                return (
                  <li
                    key={item.q}
                    className={`rounded-[22px] transition-all duration-300 ${
                      open ? 'p-[1.5px] bg-gradient-hero shadow-[0_24px_50px_-28px_rgba(124,58,237,0.7)]' : 'p-[1.5px] bg-line hover:bg-slate-300'
                    }`}
                  >
                    <div className="rounded-[20.5px] bg-white">
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-controls={panelId}
                        onClick={() => setOpenIndex(open ? null : i)}
                        className="w-full flex items-center gap-4 text-left px-5 sm:px-6 py-4 sm:py-5 cursor-pointer"
                      >
                        <span className={`flex-1 text-[15px] sm:text-base font-medium leading-snug ${open ? 'text-ink' : 'text-slate-700'}`}>
                          {tx(item.q)}
                        </span>
                        <motion.span
                          animate={{ rotate: open ? 45 : 0 }}
                          transition={{ type: 'spring', stiffness: 400, damping: 24 }}
                          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                            open ? 'bg-gradient-hero text-white' : 'bg-paper text-ink'
                          }`}
                        >
                          <Plus className="w-4 h-4" />
                        </motion.span>
                      </button>
                      <AnimatePresence initial={false}>
                        {open && (
                          <motion.div
                            id={panelId}
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.28, ease: [0.4, 0, 0.2, 1] }}
                            className="overflow-hidden"
                          >
                            <p className="px-5 sm:px-6 pb-5 -mt-1 text-sm text-slate-600 leading-relaxed max-w-[62ch]">{tx(item.a)}</p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </li>
                );
              })}
            </motion.ul>
          </AnimatePresence>

          <div className="lg:hidden mt-6 rounded-[22px] bg-ink text-white p-5 text-sm">
            <p className="font-semibold">{tx("Still stuck?")}</p>
            <p className="mt-1 text-white/65">{tx("Email")}{' '}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="underline underline-offset-2">
                {SUPPORT_EMAIL}
              </a>{' '}{tx("or call")}{' '}
              <a href={`tel:${SUPPORT_PHONE_DISPLAY.replace(/\s/g, '')}`} className="underline underline-offset-2">
                {SUPPORT_PHONE_DISPLAY}
              </a>
              .
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
