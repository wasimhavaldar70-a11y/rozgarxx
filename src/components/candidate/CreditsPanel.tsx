'use client';

import { tx, txf } from '../../i18n/tx';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Coins,
  Target,
  Wand2,
  Languages,
  MessagesSquare,
  Loader2,
  Check,
  X,
  Copy,
  ShieldCheck,
  Info,
  History,
  AlertCircle
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import {
  buildResumeText,
  CREDIT_RULES,
  CREDIT_TOOLS,
  TOOLKIT_CREDITS,
  type AtsResult,
  type CreditLedgerEntry,
  type CreditTool,
  type CreditToolId
} from '../../lib/credits';
import type { CandidateProfile, Job } from '../../types';
import { CountUp } from '../common/Motion';

const TOOL_ICONS: Record<CreditToolId, React.ElementType> = {
  ats_check: Target,
  resume_review: Wand2,
  resume_translate: Languages,
  mock_interview: MessagesSquare
};

interface CreditsPanelProps {
  profile: CandidateProfile | null;
  jobs: Job[];
  hasToolkit: boolean;
  onBuyToolkit: () => void;
}

interface CreditsState {
  configured: boolean;
  balance: number;
  nextExpiry: { amount: number; expiresAt: string } | null;
  ledger: CreditLedgerEntry[];
}

async function authHeader(): Promise<Record<string, string>> {
  if (!isSupabaseConfigured || !supabase) return {};
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function newRequestId() {
  const c = globalThis.crypto as Crypto | undefined;
  return c?.randomUUID ? c.randomUUID().replace(/-/g, '') : `${Date.now()}${Math.random().toString(36).slice(2)}`;
}

export const CreditsPanel: React.FC<CreditsPanelProps> = ({ profile, jobs, hasToolkit, onBuyToolkit }) => {
  const [state, setState] = useState<CreditsState | null>(null);
  const [loadError, setLoadError] = useState('');
  const [openTool, setOpenTool] = useState<CreditToolId | null>(null);

  // tool inputs
  const [resumeText, setResumeText] = useState('');
  const [jobId, setJobId] = useState('');
  const [jobText, setJobText] = useState('');
  const [role, setRole] = useState('');
  const [language, setLanguage] = useState<'mr' | 'hi'>('mr');

  // run state
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState('');
  const [result, setResult] = useState<{ toolId: CreditToolId; ats?: AtsResult; text?: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoadError('');
      const res = await fetch('/api/credits', { headers: await authHeader() });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not load credits.');
      setState({ configured: data.configured, balance: data.balance, nextExpiry: data.nextExpiry || null, ledger: data.ledger || [] });
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not load credits.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setResumeText(prev => prev || buildResumeText(profile));
    setRole(prev => prev || profile?.preferredJobRoles?.[0] || profile?.experience?.designation || '');
  }, [profile]);

  const jobOptions = useMemo(() => jobs.filter(j => !j.status || j.status === 'approved').slice(0, 40), [jobs]);

  const pickJob = (id: string) => {
    setJobId(id);
    const j = jobOptions.find(x => x.id === id);
    if (j) {
      setJobText([j.title, j.description, (j.requiredSkills || []).join(', ')].filter(Boolean).join('\n'));
      if (!role) setRole(j.title);
    }
  };

  const tool = openTool ? CREDIT_TOOLS.find(t => t.id === openTool)! : null;
  const balance = state?.balance ?? 0;
  const canAfford = tool ? balance >= tool.cost : false;

  const run = async () => {
    if (!tool) return;
    setRunning(true);
    setRunError('');
    setResult(null);
    try {
      const res = await fetch('/api/credits/tools', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await authHeader()) },
        body: JSON.stringify({
          toolId: tool.id,
          requestId: newRequestId(),
          resumeText,
          jobText: jobText || undefined,
          role: role || undefined,
          language: tool.id === 'resume_translate' ? language : undefined
        })
      });
      const data = await res.json();
      if (typeof data.balance === 'number') setState(s => (s ? { ...s, balance: data.balance } : s));
      if (!res.ok || !data.success) throw new Error(data.error || 'Something went wrong.');
      setResult(tool.id === 'ats_check' ? { toolId: tool.id, ats: data.result } : { toolId: tool.id, text: data.result.text });
      void load();
    } catch (e) {
      setRunError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setRunning(false);
    }
  };

  const openToolCard = (t: CreditTool) => {
    setOpenTool(prev => (prev === t.id ? null : t.id));
    setResult(null);
    setRunError('');
  };

  return (
    <div className="space-y-5">
      {/* Balance + rules */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
        <div className="xl:col-span-2 relative overflow-hidden isolate rounded-[26px] bg-ink text-white p-6 sm:p-7 flex flex-col">
          <div aria-hidden="true" className="absolute inset-0 -z-10 pointer-events-none">
            <div className="hero-mesh animate-blob-a w-[260px] h-[260px] -top-28 -right-16 bg-[#a855f7] opacity-60" />
            <div className="hero-mesh animate-blob-b w-[220px] h-[220px] -bottom-28 -left-10 bg-[#1f5eff] opacity-60" />
          </div>
          <p className="text-xs text-white/60 inline-flex items-center gap-1.5">
            <Coins className="w-3.5 h-3.5" />{' '}{tx("RozgarX Credits")}</p>
          <p className="mt-3 text-5xl font-semibold tabular-nums leading-none">
            {state ? <CountUp value={balance} /> : <span className="text-white/40">–</span>}
          </p>
          <p className="mt-1 text-sm text-white/60">{tx("credits available")}</p>
          {state?.nextExpiry && (
            <p className="mt-3 text-xs text-white/55">
              {txf('{n} expire on {date}', { n: state.nextExpiry.amount, date: new Date(state.nextExpiry.expiresAt).toLocaleDateString('en-IN') })}
            </p>
          )}
          <div className="mt-auto pt-5">
            {!hasToolkit ? (
              <button
                type="button"
                onClick={onBuyToolkit}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-full bg-white text-ink text-sm font-semibold hover:bg-white/90 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />{txf('Get {n} credits with the toolkit', { n: TOOLKIT_CREDITS })}</button>
            ) : (
              <p className="text-xs text-white/60">{tx("Career Toolkit active. Your toolkit credits are included above.")}</p>
            )}
          </div>
        </div>

        <div className="xl:col-span-3 rounded-[26px] bg-white border border-line p-6">
          <h3 className="text-base font-semibold text-ink inline-flex items-center gap-2">
            <Info className="w-4 h-4 text-[#a855f7]" />{tx("How credits work")}</h3>
          <ul className="mt-4 space-y-2.5" role="list">
            {CREDIT_RULES.map(rule => (
              <li key={rule} className="flex items-start gap-2.5 text-sm text-slate-600 leading-relaxed">
                <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                {rule}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {loadError && (
        <p className="rounded-2xl bg-rose-50 text-rose-700 text-sm p-4 inline-flex items-center gap-2">
          <AlertCircle className="w-4 h-4" /> {loadError}
        </p>
      )}
      {state && !state.configured && (
        <p className="rounded-2xl bg-amber-50 text-amber-800 text-sm p-4">{tx("Credits are being set up and will be available soon. Applying for jobs and HR chat work as usual.")}</p>
      )}

      {/* Tools */}
      <div className="rounded-[26px] bg-white border border-line p-6">
        <h3 className="text-base font-semibold text-ink">{tx("Career tools")}</h3>
        <p className="mt-1 text-sm text-slate-500">{tx("Use credits on these tools. Applying and HR chat never cost credits.")}</p>
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-3">
          {CREDIT_TOOLS.map(t => {
            const Icon = TOOL_ICONS[t.id];
            const on = openTool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => openToolCard(t)}
                aria-expanded={on}
                className={`text-left rounded-2xl p-4 flex items-start gap-3 border transition-all cursor-pointer ${
                  on ? 'border-transparent ring-2 ring-[#a855f7] bg-[#faf7ff]' : 'border-line hover:border-ink'
                }`}
              >
                <span className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${on ? 'bg-gradient-hero text-white' : 'bg-paper text-ink'}`}>
                  <Icon className="w-5 h-5" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-ink">{t.name}</span>
                    <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-paper text-[11px] font-semibold text-ink tabular-nums">
                      <Coins className="w-3 h-3" />
                      {t.cost}
                    </span>
                  </span>
                  <span className="mt-1 block text-xs text-slate-500 leading-relaxed">{tx(t.description)}</span>
                </span>
              </button>
            );
          })}
        </div>

        <AnimatePresence initial={false}>
          {tool && (
            <motion.div
              key={tool.id}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25 }}
              className="overflow-hidden"
            >
              <div className="mt-5 rounded-2xl bg-paper p-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-ink">{tool.name}</p>
                  <button type="button" onClick={() => setOpenTool(null)} aria-label={tx("Close tool")} className="w-8 h-8 rounded-full hover:bg-white flex items-center justify-center cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <label className="block">
                  <span className="text-xs font-medium text-slate-600">{tx("Your resume text (from your profile, edit freely)")}</span>
                  <textarea
                    value={resumeText}
                    onChange={e => setResumeText(e.target.value)}
                    rows={7}
                    maxLength={8000}
                    className="mt-1.5 w-full rounded-xl border border-line bg-white p-3 text-sm text-ink leading-relaxed focus:outline-none focus:border-ink"
                  />
                </label>

                {(tool.id === 'ats_check' || tool.id === 'mock_interview') && (
                  <div className="grid sm:grid-cols-2 gap-3">
                    <label className="block">
                      <span className="text-xs font-medium text-slate-600">
                        {tool.id === 'ats_check' ? tx("Compare with a job") : tx("Job (optional)")}
                      </span>
                      <select
                        value={jobId}
                        onChange={e => pickJob(e.target.value)}
                        className="mt-1.5 w-full min-h-[44px] rounded-xl border border-line bg-white px-3 text-sm text-ink cursor-pointer"
                      >
                        <option value="">{tx("Choose a job or paste below")}</option>
                        {jobOptions.map(j => (
                          <option key={j.id} value={j.id}>
                            {tx(j.title)}
                          </option>
                        ))}
                      </select>
                    </label>
                    {tool.id === 'mock_interview' && (
                      <label className="block">
                        <span className="text-xs font-medium text-slate-600">{tx("Role you are preparing for")}</span>
                        <input
                          value={role}
                          onChange={e => setRole(e.target.value)}
                          maxLength={120}
                          placeholder={tx("e.g. CNC operator")}
                          className="mt-1.5 w-full min-h-[44px] rounded-xl border border-line bg-white px-3 text-sm text-ink"
                        />
                      </label>
                    )}
                  </div>
                )}

                {tool.id === 'ats_check' && (
                  <label className="block">
                    <span className="text-xs font-medium text-slate-600">{tx("Job description")}</span>
                    <textarea
                      value={jobText}
                      onChange={e => {
                        setJobText(e.target.value);
                        setJobId('');
                      }}
                      rows={4}
                      maxLength={6000}
                      placeholder={tx("Paste the job description here")}
                      className="mt-1.5 w-full rounded-xl border border-line bg-white p-3 text-sm text-ink focus:outline-none focus:border-ink"
                    />
                  </label>
                )}

                {tool.id === 'resume_review' && (
                  <label className="block sm:max-w-sm">
                    <span className="text-xs font-medium text-slate-600">{tx("Target role (optional)")}</span>
                    <input
                      value={role}
                      onChange={e => setRole(e.target.value)}
                      maxLength={120}
                      placeholder={tx("e.g. Accounts executive")}
                      className="mt-1.5 w-full min-h-[44px] rounded-xl border border-line bg-white px-3 text-sm text-ink"
                    />
                  </label>
                )}

                {tool.id === 'resume_translate' && (
                  <div className="inline-flex p-1 rounded-full bg-white border border-line">
                    {(['mr', 'hi'] as const).map(l => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => setLanguage(l)}
                        aria-pressed={language === l}
                        className={`px-4 min-h-[36px] rounded-full text-sm font-medium cursor-pointer ${language === l ? 'bg-ink text-white' : 'text-slate-600'}`}
                      >
                        {l === 'mr' ? 'मराठी' : 'हिंदी'}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={run}
                    disabled={running || !canAfford || !state?.configured}
                    className="inline-flex items-center gap-2 min-h-[46px] px-6 rounded-full bg-gradient-hero text-white text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Coins className="w-4 h-4" />}
                    {running ? tx("Working…") : txf('Use {n} credits', { n: tool.cost })}
                  </button>
                  {!canAfford && state?.configured && (
                    <span className="text-xs text-slate-500">{txf('You need {n} more credits.', { n: tool.cost - balance })}{' '}
                      {!hasToolkit && (
                        <button type="button" onClick={onBuyToolkit} className="font-semibold text-blue-600 hover:text-ink cursor-pointer">{tx("Get the toolkit")}</button>
                      )}
                    </span>
                  )}
                  {tool.usesAi && <span className="text-xs text-slate-400">{tx("If the AI can't finish, your credits come back automatically.")}</span>}
                </div>

                {runError && (
                  <p className="rounded-xl bg-rose-50 text-rose-700 text-sm p-3 inline-flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> {runError}
                  </p>
                )}

                {result?.ats && (
                  <div className="rounded-2xl bg-white border border-line p-5">
                    <div className="flex items-center gap-4">
                      <span
                        className="relative w-20 h-20 rounded-full shrink-0"
                        style={{ background: `conic-gradient(#a855f7 ${result.ats.score * 3.6}deg, #eef1f6 0deg)` }}
                      >
                        <span className="absolute inset-[6px] rounded-full bg-white flex items-center justify-center text-xl font-semibold text-ink tabular-nums">
                          {result.ats.score}
                        </span>
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-ink">{tx("Match score")}</p>
                        <p className="text-xs text-slate-500">{tx("Based on job keywords and resume structure. Aim for 70+.")}</p>
                      </div>
                    </div>
                    {result.ats.matched.length > 0 && (
                      <>
                        <p className="mt-5 text-xs font-medium text-slate-600">{tx("Found in your resume")}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {result.ats.matched.map(k => (
                            <span key={k} className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs">
                              {k}
                            </span>
                          ))}
                        </div>
                      </>
                    )}
                    {result.ats.missing.length > 0 && (
                      <>
                        <p className="mt-4 text-xs font-medium text-slate-600">{tx("Add these if they are true for you")}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {result.ats.missing.map(k => (
                            <span key={k} className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 text-xs">
                              {k}
                            </span>
                          ))}
                        </div>
                      </>
                    )}
                    <ul className="mt-5 space-y-2" role="list">
                      {result.ats.checks.map(c => (
                        <li key={c.label} className="flex items-start gap-2.5 text-sm">
                          <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${c.ok ? 'bg-emerald-500 text-white' : 'bg-amber-100 text-amber-700'}`}>
                            {c.ok ? <Check className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                          </span>
                          <span>
                            <span className="text-ink">{tx(c.label)}</span>
                            {!c.ok && <span className="block text-xs text-slate-500">{tx(c.tip)}</span>}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {result?.text && (
                  <div className="rounded-2xl bg-white border border-line p-5">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-semibold text-ink">{tx("Result")}</p>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(result.text || '');
                          setCopied(true);
                          setTimeout(() => setCopied(false), 1500);
                        }}
                        className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full border border-line text-xs font-medium hover:border-ink cursor-pointer"
                      >
                        {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copied ? tx("Copied") : tx("Copy")}
                      </button>
                    </div>
                    <div className="mt-3 text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{tx(result.text)}</div>
                    <p className="mt-4 text-[11px] text-slate-400">{tx("AI suggestions can be wrong. Check everything before using it in your resume.")}</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* History */}
      <div className="rounded-[26px] bg-white border border-line p-6">
        <h3 className="text-base font-semibold text-ink inline-flex items-center gap-2">
          <History className="w-4 h-4 text-slate-400" />{tx("Credit history")}</h3>
        {!state || state.ledger.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">{tx("No credit activity yet.")}</p>
        ) : (
          <ul className="mt-3 divide-y divide-line" role="list">
            {state.ledger.map(e => (
              <li key={e.id || `${e.kind}-${e.createdAt}`} className="py-3 flex items-center justify-between gap-3">
                <span className="min-w-0">
                  <span className="block text-sm text-ink truncate">{e.reason}</span>
                  <span className="block text-xs text-slate-400">
                    {new Date(e.createdAt).toLocaleDateString('en-IN')}
                    {e.expiresAt && e.delta > 0 ? ` · ${txf('valid till {date}', { date: new Date(e.expiresAt).toLocaleDateString('en-IN') })}` : ''}
                  </span>
                </span>
                <span className={`text-sm font-semibold tabular-nums ${e.delta > 0 ? 'text-emerald-600' : 'text-ink'}`}>
                  {e.delta > 0 ? `+${e.delta}` : e.delta}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
