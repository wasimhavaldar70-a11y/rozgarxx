'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView } from 'motion/react';
import { Send, ShieldCheck, MessageSquare, CalendarCheck } from 'lucide-react';

/**
 * Animated story: a job seeker applies from their phone, RozgarX checks the
 * employer, the HR replies in chat and an interview gets fixed. Loops while
 * the section is on screen; the step captions can also be clicked.
 */

const STEPS = [
  { icon: Send, title: 'You apply in one tap', body: 'Your profile goes out from your phone. Free, no agent.' },
  { icon: ShieldCheck, title: 'RozgarX checks the employer', body: 'Only KYC-verified companies can receive applications.' },
  { icon: MessageSquare, title: 'HR replies in chat', body: 'Talk inside RozgarX. Your number stays private.' },
  { icon: CalendarCheck, title: 'Interview fixed', body: 'Date, time and place, all in one message.' }
];

const PHASE_MS = 2600;

// Positions (SVG units) for the travelling items
const DOC_POS = [
  { x: 205, y: 222 }, // at candidate's phone
  { x: 425, y: 190 }, // inside platform
  { x: 655, y: 222 }, // at HR laptop
  { x: 655, y: 222 }
];

const SCREEN_TEXT = [
  { title: 'New application', sub: 'Ravi · CNC operator' },
  { title: 'Employer verified', sub: 'GSTIN checked ✓' },
  { title: 'Message from HR', sub: 'Shreya · HR team' },
  { title: 'Interview fixed', sub: 'Mon · 11:00 AM' }
];

const CONFETTI = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2;
  const dist = 70 + (i % 3) * 22;
  return {
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist - 20,
    color: ['#1f5eff', '#a855f7', '#ec4899', '#f97316', '#10b981'][i % 5],
    r: 3 + (i % 3)
  };
});

export const ConnectScene: React.FC = () => {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: '-80px' });
  const [phase, setPhase] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!inView || paused) return;
    const id = window.setInterval(() => setPhase(p => (p + 1) % STEPS.length), PHASE_MS);
    return () => window.clearInterval(id);
  }, [inView, paused]);

  useEffect(() => {
    if (!paused) return;
    const id = window.setTimeout(() => setPaused(false), 8000);
    return () => window.clearTimeout(id);
  }, [paused, phase]);

  const doc = DOC_POS[phase];
  const screen = SCREEN_TEXT[phase];

  return (
    <section className="py-14 sm:py-20 bg-white overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="sr-only">How an application travels on RozgarX</h2>
        <div ref={ref} className="rounded-[32px] bg-white border border-line overflow-hidden shadow-[0_30px_70px_-40px_rgba(15,23,42,0.35)]">
          {/* Scene */}
          <div className="relative bg-gradient-to-b from-[#f4f7ff] to-white">
            <svg viewBox="0 0 860 400" className="w-full h-auto block" role="img" aria-label={`${STEPS[phase].title}. ${STEPS[phase].body}`}>
              <defs>
                <linearGradient id="cs-brand" x1="0" x2="1" y1="0" y2="1">
                  <stop offset="0%" stopColor="#1f5eff" />
                  <stop offset="55%" stopColor="#a855f7" />
                  <stop offset="100%" stopColor="#ec4899" />
                </linearGradient>
                <radialGradient id="cs-glow">
                  <stop offset="0%" stopColor="#a855f7" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#a855f7" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* floor + soft shapes */}
              <ellipse cx="430" cy="380" rx="420" ry="16" fill="#eef1f6" />
              <circle cx="430" cy="200" r="190" fill="url(#cs-glow)" />

              {/* connection paths */}
              <path d="M215 215 C 300 150, 340 150, 395 185" className="cs-dash" stroke="url(#cs-brand)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
              <path d="M465 185 C 520 150, 570 150, 650 215" className="cs-dash" stroke="url(#cs-brand)" strokeWidth="2.5" fill="none" strokeLinecap="round" />

              {/* ---------------- Candidate (left) ---------------- */}
              <g>
                {/* legs */}
                <rect x="132" y="292" width="20" height="82" rx="9" fill="#1e293b" />
                <rect x="160" y="292" width="20" height="82" rx="9" fill="#1e293b" />
                <ellipse cx="140" cy="376" rx="16" ry="6" fill="#0b1220" />
                <ellipse cx="172" cy="376" rx="16" ry="6" fill="#0b1220" />
                {/* torso */}
                <rect x="118" y="196" width="76" height="110" rx="30" fill="#1f5eff" />
                <path d="M146 196 L156 214 L166 196 Z" fill="#ffffff" opacity="0.9" />
                {/* resting arm (waves in phase 3) */}
                <motion.g
                  style={{ originX: 0.5, originY: 0 }}
                  animate={phase === 3 ? { rotate: [0, 155, 130, 155, 130] } : { rotate: 0 }}
                  transition={{ duration: 1.4, ease: 'easeInOut' }}
                >
                  <rect x="112" y="206" width="20" height="78" rx="10" fill="#1a4fd6" />
                  <circle cx="122" cy="286" r="10" fill="#c68642" />
                </motion.g>
                {/* phone arm */}
                <path d="M186 214 C 206 232, 206 246, 196 252" stroke="#1a4fd6" strokeWidth="20" strokeLinecap="round" fill="none" />
                <rect x="186" y="214" width="26" height="42" rx="6" fill="#0b1220" />
                <motion.rect
                  x="189"
                  y="218"
                  width="20"
                  height="32"
                  rx="4"
                  animate={{ fill: phase === 0 || phase === 2 || phase === 3 ? '#a855f7' : '#334155' }}
                  transition={{ duration: 0.4 }}
                />
                <circle cx="196" cy="252" r="9" fill="#c68642" />
                {/* neck + head */}
                <rect x="148" y="176" width="16" height="24" rx="6" fill="#b5763a" />
                <motion.g animate={{ rotate: phase === 2 ? 6 : 0 }} style={{ originX: 0.5, originY: 1 }} transition={{ duration: 0.5 }}>
                  <circle cx="156" cy="150" r="30" fill="#c68642" />
                  <path d="M126 146 C 126 116, 186 112, 186 144 C 176 132, 150 130, 136 140 Z" fill="#111827" />
                  <circle cx="146" cy="152" r="3" fill="#111827" />
                  <circle cx="166" cy="152" r="3" fill="#111827" />
                  <motion.path
                    d="M146 164 Q 156 172 166 164"
                    stroke="#111827"
                    strokeWidth="2.5"
                    fill="none"
                    strokeLinecap="round"
                    animate={{ d: phase === 3 ? 'M144 162 Q 156 176 168 162' : 'M146 164 Q 156 170 166 164' }}
                  />
                </motion.g>
              </g>
              <text x="156" y="104" textAnchor="middle" className="fill-slate-500" style={{ fontSize: 12, fontWeight: 500 }}>
                Job seeker
              </text>

              {/* ---------------- Platform (centre) ---------------- */}
              <motion.g animate={{ y: [0, -6, 0] }} transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}>
                <rect x="360" y="70" width="140" height="250" rx="28" fill="#0b1220" />
                <rect x="370" y="80" width="120" height="230" rx="20" fill="#ffffff" />
                {/* logo */}
                <rect x="408" y="96" width="44" height="44" rx="12" fill="url(#cs-brand)" />
                <path d="M418 112 l12 -6 l12 6 M418 119 l12 -6 l12 6 M418 126 l12 -6 l12 6" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                <text x="430" y="160" textAnchor="middle" style={{ fontSize: 13, fontWeight: 600 }} fill="#0b1220">
                  RozgarX
                </text>
                {/* status card */}
                <AnimatePresence mode="wait">
                  <motion.g
                    key={phase}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.3 }}
                  >
                    <rect x="380" y="232" width="100" height="62" rx="14" fill="#f4f7ff" />
                    <circle cx="398" cy="252" r="9" fill={phase === 1 ? '#10b981' : 'url(#cs-brand)'} />
                    <path
                      d={phase === 1 ? 'M393 252 l4 4 l7 -8' : 'M394 252 h8 M398 248 v8'}
                      stroke="#fff"
                      strokeWidth="2.2"
                      fill="none"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <text x="412" y="249" style={{ fontSize: 9, fontWeight: 600 }} fill="#0b1220">
                      {screen.title.split(' ')[0]}
                    </text>
                    <text x="412" y="260" style={{ fontSize: 9, fontWeight: 600 }} fill="#0b1220">
                      {screen.title.split(' ').slice(1).join(' ')}
                    </text>
                    <text x="388" y="282" style={{ fontSize: 8.5 }} fill="#64748b">
                      {screen.sub}
                    </text>
                  </motion.g>
                </AnimatePresence>
                {/* verify shield pop */}
                <motion.g
                  initial={false}
                  animate={phase === 1 ? { scale: 1, opacity: 1 } : { scale: 0.4, opacity: 0 }}
                  style={{ originX: 0.5, originY: 0.5 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 18 }}
                >
                  <circle cx="430" cy="196" r="20" fill="#10b981" />
                  <path d="M421 196 l6 6 l12 -13" stroke="#fff" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </motion.g>
              </motion.g>

              {/* ---------------- HR (right) ---------------- */}
              <g>
                {/* chair back */}
                <rect x="712" y="180" width="96" height="120" rx="24" fill="#e2e8f0" />
                {/* torso */}
                <rect x="722" y="200" width="78" height="110" rx="30" fill="#7c3aed" />
                <path d="M748 200 Q 761 230 774 200" stroke="#f9a8d4" strokeWidth="7" fill="none" strokeLinecap="round" />
                {/* lanyard */}
                <path d="M752 204 L761 246 L770 204" stroke="#0b1220" strokeWidth="2" fill="none" />
                <rect x="753" y="244" width="16" height="20" rx="3" fill="#ffffff" stroke="#0b1220" strokeWidth="1.5" />
                {/* arms to laptop */}
                <motion.path
                  d="M730 222 C 706 248, 690 268, 676 274"
                  stroke="#6d28d9"
                  strokeWidth="20"
                  strokeLinecap="round"
                  fill="none"
                  animate={phase === 2 ? { d: ['M730 222 C 706 248, 690 268, 676 274', 'M730 222 C 706 248, 690 262, 680 270', 'M730 222 C 706 248, 690 268, 676 274'] } : {}}
                  transition={{ duration: 0.5, repeat: phase === 2 ? 3 : 0 }}
                />
                <circle cx="676" cy="274" r="9" fill="#8d5a3b" />
                {/* neck + head */}
                <rect x="753" y="180" width="16" height="24" rx="6" fill="#7a4b30" />
                <motion.g animate={{ rotate: phase === 1 ? -6 : 0 }} style={{ originX: 0.5, originY: 1 }} transition={{ duration: 0.5 }}>
                  <circle cx="761" cy="154" r="30" fill="#8d5a3b" />
                  <circle cx="785" cy="128" r="13" fill="#1f2937" />
                  <path d="M731 152 C 728 118, 794 116, 791 150 C 780 136, 748 132, 735 160 Z" fill="#1f2937" />
                  <circle cx="751" cy="156" r="3" fill="#111827" />
                  <circle cx="771" cy="156" r="3" fill="#111827" />
                  <circle cx="733" cy="164" r="3" fill="#f59e0b" />
                  <motion.path
                    stroke="#111827"
                    strokeWidth="2.5"
                    fill="none"
                    strokeLinecap="round"
                    animate={{ d: phase >= 2 ? 'M749 166 Q 761 178 773 166' : 'M751 168 Q 761 172 771 168' }}
                  />
                </motion.g>
                {/* desk */}
                <rect x="600" y="296" width="230" height="14" rx="7" fill="#cbd5e1" />
                <rect x="616" y="310" width="10" height="66" rx="4" fill="#cbd5e1" />
                <rect x="804" y="310" width="10" height="66" rx="4" fill="#cbd5e1" />
                {/* laptop (back facing us) */}
                <rect x="620" y="232" width="76" height="60" rx="8" fill="#e6eaf0" stroke="#cbd5e1" />
                <motion.circle
                  cx="658"
                  cy="262"
                  r="9"
                  animate={{ fill: phase >= 2 ? '#a855f7' : '#cbd5e1', scale: phase === 2 ? [1, 1.3, 1] : 1 }}
                  style={{ originX: 0.5, originY: 0.5 }}
                  transition={{ duration: 0.6 }}
                />
                <rect x="610" y="290" width="96" height="7" rx="3" fill="#94a3b8" />
                {/* mug */}
                <rect x="788" y="272" width="18" height="22" rx="4" fill="#f97316" />
                <path d="M806 278 q 8 0 8 7 q 0 7 -8 7" stroke="#f97316" strokeWidth="3" fill="none" />
              </g>
              <text x="761" y="104" textAnchor="middle" className="fill-slate-500" style={{ fontSize: 12, fontWeight: 500 }}>
                HR, verified company
              </text>

              {/* ---------------- Travelling resume card ---------------- */}
              <motion.g
                initial={false}
                animate={{ x: doc.x - 22, y: doc.y - 28, opacity: phase >= 2 ? 0 : 1, scale: phase === 1 ? 0.85 : 1 }}
                transition={{ type: 'spring', stiffness: 60, damping: 14 }}
              >
                <rect width="44" height="56" rx="7" fill="#ffffff" stroke="#e2e8f0" />
                <circle cx="13" cy="14" r="6" fill="#c68642" />
                <rect x="23" y="10" width="15" height="4" rx="2" fill="#1f5eff" />
                <rect x="23" y="17" width="10" height="3" rx="1.5" fill="#cbd5e1" />
                <rect x="7" y="28" width="30" height="3" rx="1.5" fill="#cbd5e1" />
                <rect x="7" y="35" width="26" height="3" rx="1.5" fill="#cbd5e1" />
                <rect x="7" y="42" width="30" height="3" rx="1.5" fill="#cbd5e1" />
              </motion.g>

              {/* ---------------- HR message bubble → candidate ---------------- */}
              <AnimatePresence>
                {phase >= 2 && (
                  <motion.g
                    key="hr-msg"
                    initial={{ x: 600, y: 120, opacity: 0, scale: 0.6 }}
                    animate={{ x: phase === 2 ? 230 : 210, y: phase === 2 ? 40 : 30, opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    transition={{ type: 'spring', stiffness: 50, damping: 13 }}
                  >
                    <rect width="190" height="46" rx="16" fill="#7c3aed" />
                    <path d="M18 46 l-6 12 l18 -12 Z" fill="#7c3aed" />
                    <text x="14" y="20" style={{ fontSize: 11, fontWeight: 600 }} fill="#ffffff">
                      Hi Ravi! Interview on Monday,
                    </text>
                    <text x="14" y="35" style={{ fontSize: 11 }} fill="#ede9fe">
                      11 AM at our Chakan office?
                    </text>
                  </motion.g>
                )}
              </AnimatePresence>

              {/* candidate reply */}
              <AnimatePresence>
                {phase === 3 && (
                  <motion.g
                    key="reply"
                    initial={{ opacity: 0, scale: 0.5, x: 30, y: 196 }}
                    animate={{ opacity: 1, scale: 1, x: 30, y: 196 }}
                    exit={{ opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 18, delay: 0.5 }}
                  >
                    <rect width="74" height="30" rx="12" fill="#1f5eff" />
                    <text x="37" y="19" textAnchor="middle" style={{ fontSize: 11, fontWeight: 600 }} fill="#ffffff">
                      Yes! 👍
                    </text>
                  </motion.g>
                )}
              </AnimatePresence>

              {/* confetti */}
              {phase === 3 &&
                CONFETTI.map((c, i) => (
                  <motion.circle
                    key={i}
                    r={c.r}
                    fill={c.color}
                    initial={{ cx: 430, cy: 190, opacity: 1 }}
                    animate={{ cx: 430 + c.x, cy: 190 + c.y, opacity: 0 }}
                    transition={{ duration: 1.4, ease: 'easeOut', delay: 0.3 }}
                  />
                ))}
            </svg>
          </div>

          {/* Step captions (clickable) */}
          <ol className="grid grid-cols-2 lg:grid-cols-4 border-t border-line" role="list">
            {STEPS.map((step, i) => {
              const Icon = step.icon;
              const on = i === phase;
              return (
                <li
                  key={step.title}
                  className={[
                    'border-line',
                    i % 2 === 1 ? 'border-l' : i > 0 ? 'lg:border-l' : '',
                    i >= 2 ? 'border-t lg:border-t-0' : ''
                  ].join(' ')}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setPhase(i);
                      setPaused(true);
                    }}
                    aria-current={on ? 'step' : undefined}
                    className="relative w-full h-full text-left p-4 sm:p-5 cursor-pointer group"
                  >
                    <span className="absolute top-0 left-0 right-0 h-[3px] bg-transparent overflow-hidden">
                      {on && (
                        <motion.span
                          key={`${phase}-${paused}`}
                          className="block h-full bg-gradient-hero"
                          initial={{ width: '0%' }}
                          animate={{ width: '100%' }}
                          transition={{ duration: paused ? 0.3 : PHASE_MS / 1000, ease: 'linear' }}
                        />
                      )}
                    </span>
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                        on ? 'bg-gradient-hero text-white' : 'bg-paper text-slate-500 group-hover:text-ink'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className={`mt-3 block text-sm font-semibold ${on ? 'text-ink' : 'text-slate-500'}`}>{step.title}</span>
                    <span className="mt-1 block text-xs text-slate-500 leading-relaxed">{step.body}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
};
