'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  MessageSquare,
  Send,
  Lock,
  Building2,
  Phone,
  Check,
  CheckCheck,
  Loader2,
  Plus,
  Search,
  UserCircle2,
  ArrowLeft,
  BellRing,
  Briefcase
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { formatWhatsAppNumber } from '../../lib/pricing';
import { HRMessage, Job } from '../../types';

export interface HRChatConversationItem {
  id: string;
  candidateId: string;
  employerId: string;
  companyId: string;
  jobId?: string | null;
  companyName: string;
  hrContactName?: string | null;
  hrContactPhone?: string | null;
  whatsappDigits?: string | null;
  candidateName: string;
  candidatePhotoUrl?: string | null;
  jobTitle?: string | null;
  lastMessagePreview?: string | null;
  lastMessageAt: string;
  unreadByCandidate: number;
  unreadByEmployer: number;
}

interface HRChatPanelProps {
  viewerRole: 'candidate' | 'employer';
  currentUserId: string;
  isPaidStudent?: boolean;
  onRequestPayment?: () => void;
  initialConversationId?: string | null;
  availableJobs?: Job[];
  onUnreadCountChange?: (count: number) => void;
}

export const HRChatPanel: React.FC<HRChatPanelProps> = ({
  viewerRole,
  currentUserId,
  isPaidStudent = true,
  onRequestPayment,
  initialConversationId,
  availableJobs = [],
  onUnreadCountChange
}) => {
  const [conversations, setConversations] = useState<HRChatConversationItem[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(initialConversationId || null);
  const [messages, setMessages] = useState<HRMessage[]>([]);
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [showNewChatPicker, setShowNewChatPicker] = useState(false);
  const [startingConvId, setStartingConvId] = useState<string | null>(null);
  const [mobileShowThread, setMobileShowThread] = useState(Boolean(initialConversationId));
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const getToken = async () => {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  };

  const fetchConversations = useCallback(async () => {
    if (viewerRole === 'candidate' && !isPaidStudent) {
      setLoadingConvs(false);
      setConversations([]);
      onUnreadCountChange?.(0);
      return;
    }

    try {
      const token = await getToken();
      if (!token) {
        setLoadingConvs(false);
        return;
      }
      const res = await fetch('/api/chat/conversations', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const list: HRChatConversationItem[] = data.conversations || [];
        setConversations(list);
        onUnreadCountChange?.(Number(data.totalUnread || 0));
        if (!selectedConvId && list.length > 0) {
          setSelectedConvId(list[0].id);
        }
      } else if (data.paymentRequired) {
        setErrorMsg(data.error || 'Registration payment required.');
      }
    } catch {
      // ignore transient errors
    } finally {
      setLoadingConvs(false);
    }
  }, [viewerRole, isPaidStudent, selectedConvId, onUnreadCountChange]);

  const fetchMessages = useCallback(async (conversationId: string) => {
    if (!conversationId) return;
    setLoadingMsgs(true);
    try {
      const token = await getToken();
      if (!token) return;
      const res = await fetch(`/api/chat/messages?conversationId=${encodeURIComponent(conversationId)}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setMessages(data.messages || []);
        setConversations((prev) =>
          prev.map((c) =>
            c.id === conversationId
              ? viewerRole === 'candidate'
                ? { ...c, unreadByCandidate: 0 }
                : { ...c, unreadByEmployer: 0 }
              : c
          )
        );
      } else {
        setErrorMsg(data.error || 'Could not load conversation.');
      }
    } catch {
      setErrorMsg('Failed to load messages.');
    } finally {
      setLoadingMsgs(false);
    }
  }, [viewerRole]);

  useEffect(() => {
    if (initialConversationId) {
      setSelectedConvId(initialConversationId);
      setMobileShowThread(true);
    }
  }, [initialConversationId]);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  useEffect(() => {
    if (selectedConvId && (viewerRole !== 'candidate' || isPaidStudent)) {
      fetchMessages(selectedConvId);
    } else {
      setMessages([]);
    }
  }, [selectedConvId, viewerRole, isPaidStudent, fetchMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  // Real-time subscription via Supabase Realtime + gentle periodic sync fallback
  useEffect(() => {
    if (viewerRole === 'candidate' && !isPaidStudent) return;
    if (!supabase) return;

    const channel = supabase
      .channel(`hr-chat-${currentUserId}-${selectedConvId || 'list'}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'hr_conversations' },
        () => {
          fetchConversations();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'hr_messages',
          ...(selectedConvId ? { filter: `conversation_id=eq.${selectedConvId}` } : {})
        },
        (payload) => {
          const row: any = payload.new;
          if (!row) return;
          if (selectedConvId && row.conversation_id === selectedConvId) {
            setMessages((prev) => {
              if (prev.some((m) => m.id === row.id)) return prev;
              return [
                ...prev,
                {
                  id: row.id,
                  conversationId: row.conversation_id,
                  senderUserId: row.sender_user_id,
                  senderRole: row.sender_role,
                  senderName: row.sender_name,
                  body: row.body,
                  isRead: Boolean(row.is_read),
                  readAt: row.read_at || null,
                  createdAt: row.created_at
                }
              ];
            });
          }
          fetchConversations();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'hr_messages',
          ...(selectedConvId ? { filter: `conversation_id=eq.${selectedConvId}` } : {})
        },
        (payload) => {
          const row: any = payload.new;
          if (!row) return;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === row.id ? { ...m, isRead: Boolean(row.is_read), readAt: row.read_at || null } : m
            )
          );
        }
      )
      .subscribe();

    return () => {
      supabase?.removeChannel(channel);
    };
  }, [currentUserId, selectedConvId, viewerRole, isPaidStudent, fetchConversations]);

  // Paywall block for unpaid students
  if (viewerRole === 'candidate' && !isPaidStudent) {
    return (
      <div className="bg-white rounded-2xl border border-amber-200 p-6 sm:p-10 text-center space-y-4 shadow-sm">
        <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
          <Lock className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-bold text-slate-900">Direct HR Chat Locked</h3>
        <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
          Register for ₹199 + 18% GST to unlock company details and connect directly with employers.
        </p>
        <div className="inline-flex items-center gap-2 text-xs text-slate-500 bg-slate-50 px-3 py-1.5 rounded-full border border-slate-200">
          <BellRing className="w-3.5 h-3.5 text-indigo-600" />
          Real-time messaging &amp; HR contact numbers unlock immediately after payment verification
        </div>
        {onRequestPayment && (
          <div className="pt-2">
            <button
              type="button"
              onClick={onRequestPayment}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-sm shadow-md cursor-pointer"
            >
              Pay ₹234.82 (₹199 + 18% GST) to Unlock HR Chat
            </button>
          </div>
        )}
      </div>
    );
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConvId || !draft.trim() || sending) return;
    setSending(true);
    setErrorMsg('');
    const bodyText = draft.trim();
    setDraft('');

    try {
      const token = await getToken();
      if (!token) throw new Error('Session expired. Please sign in again.');

      const res = await fetch('/api/chat/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ conversationId: selectedConvId, body: bodyText })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setDraft(bodyText);
        throw new Error(data.error || 'Failed to send message.');
      }
      setMessages((prev) => (prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]));
      fetchConversations();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleStartNewConversation = async (job: Job) => {
    setStartingConvId(job.id);
    setErrorMsg('');
    try {
      const token = await getToken();
      if (!token) throw new Error('Please log in to start chatting.');

      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(job.id);
      const res = await fetch('/api/chat/conversations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(isUuid ? { jobId: job.id } : { companyId: job.companyId })
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.conversation) {
        throw new Error(data.error || 'Could not start conversation with this employer.');
      }
      setShowNewChatPicker(false);
      await fetchConversations();
      setSelectedConvId(data.conversation.id);
      setMobileShowThread(true);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to start HR conversation.');
    } finally {
      setStartingConvId(null);
    }
  };

  const selectedConv = conversations.find((c) => c.id === selectedConvId) || null;
  const filteredConvs = conversations.filter((c) => {
    const q = searchTerm.toLowerCase();
    return (
      !q ||
      c.companyName.toLowerCase().includes(q) ||
      c.candidateName.toLowerCase().includes(q) ||
      (c.jobTitle || '').toLowerCase().includes(q)
    );
  });

  // Live DB jobs eligible for starting a direct HR thread
  const uuidJobs = availableJobs.filter(
    (j) =>
      !j.isRestrictedLocked &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(j.id)
  );

  const selectedWa = formatWhatsAppNumber(selectedConv?.hrContactPhone);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[540px] max-h-[680px]">
        {/* Conversations List Sidebar */}
        <div
          className={`lg:col-span-4 border-r border-slate-200 flex flex-col bg-slate-50/70 ${
            mobileShowThread ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="p-4 border-b border-slate-200 bg-white space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900 flex items-center gap-2 text-sm">
                <MessageSquare className="w-4 h-4 text-indigo-600" />
                {viewerRole === 'candidate' ? 'Company HR Inbox' : 'Candidate Messages'}
              </h3>
              {viewerRole === 'candidate' && uuidJobs.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowNewChatPicker(!showNewChatPicker)}
                  className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> New HR Chat
                </button>
              )}
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={viewerRole === 'candidate' ? 'Search company or job...' : 'Search student or job...'}
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>

            {showNewChatPicker && viewerRole === 'candidate' && (
              <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-2.5 space-y-1.5 max-h-48 overflow-y-auto">
                <p className="text-[11px] font-bold text-indigo-900 px-1">Select a verified hiring job:</p>
                {uuidJobs.map((job) => (
                  <button
                    key={job.id}
                    type="button"
                    disabled={startingConvId === job.id}
                    onClick={() => handleStartNewConversation(job)}
                    className="w-full text-left p-2 rounded-lg bg-white hover:bg-indigo-100/70 border border-indigo-100 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{job.companyName}</p>
                      <p className="text-[11px] text-slate-500 truncate">{job.title}</p>
                    </div>
                    {startingConvId === job.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600 shrink-0" />
                    ) : (
                      <Send className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {loadingConvs ? (
              <div className="p-8 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-indigo-600" /> Loading chats...
              </div>
            ) : filteredConvs.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <MessageSquare className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs font-semibold text-slate-700">No conversations yet</p>
                <p className="text-[11px] text-slate-500">
                  {viewerRole === 'candidate'
                    ? 'Open any job posting and click "Chat with HR" or click "New HR Chat" above.'
                    : 'Paid candidates messaging your HR team will appear here in real time.'}
                </p>
              </div>
            ) : (
              filteredConvs.map((conv) => {
                const unread = viewerRole === 'candidate' ? conv.unreadByCandidate : conv.unreadByEmployer;
                const active = conv.id === selectedConvId;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      setSelectedConvId(conv.id);
                      setMobileShowThread(true);
                    }}
                    className={`w-full text-left p-3.5 transition-colors flex items-start gap-3 cursor-pointer ${
                      active ? 'bg-indigo-50/90 border-l-4 border-l-indigo-600' : 'hover:bg-white'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 overflow-hidden font-bold text-sm">
                      {viewerRole === 'employer' && conv.candidatePhotoUrl ? (
                        <img src={conv.candidatePhotoUrl} alt={conv.candidateName} className="w-full h-full object-cover" />
                      ) : viewerRole === 'candidate' ? (
                        <Building2 className="w-5 h-5" />
                      ) : (
                        <UserCircle2 className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <p className="font-bold text-xs text-slate-900 truncate">
                          {viewerRole === 'candidate' ? conv.companyName : conv.candidateName}
                        </p>
                        {unread > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold">
                            {unread}
                          </span>
                        )}
                      </div>
                      {conv.jobTitle && (
                        <p className="text-[11px] font-medium text-indigo-700 truncate flex items-center gap-1 mt-0.5">
                          <Briefcase className="w-3 h-3 shrink-0" /> {conv.jobTitle}
                        </p>
                      )}
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {conv.lastMessagePreview || 'Conversation started'}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Active Conversation Thread */}
        <div
          className={`lg:col-span-8 flex flex-col bg-white ${
            !mobileShowThread ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {selectedConv ? (
            <>
              {/* Thread Header */}
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/60">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileShowThread(false)}
                    className="lg:hidden p-1.5 rounded-lg hover:bg-slate-200 text-slate-600 cursor-pointer"
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="min-w-0">
                    <h4 className="font-bold text-sm text-slate-900 truncate">
                      {viewerRole === 'candidate' ? selectedConv.companyName : selectedConv.candidateName}
                    </h4>
                    <p className="text-xs text-slate-500 truncate">
                      {viewerRole === 'candidate'
                        ? `HR: ${selectedConv.hrContactName || 'Hiring Team'}${
                            selectedConv.jobTitle ? ` • ${selectedConv.jobTitle}` : ''
                          }`
                        : `Applicant Inquiry${selectedConv.jobTitle ? ` • ${selectedConv.jobTitle}` : ''}`}
                    </p>
                  </div>
                </div>

                {viewerRole === 'candidate' && selectedWa.isValid && (
                  <a
                    href={`https://wa.me/${selectedWa.waDigits}?text=${encodeURIComponent(
                      `Hello ${selectedConv.hrContactName || 'HR Team'}, I am reaching out from RozgarX regarding ${
                        selectedConv.jobTitle || 'open positions'
                      } at ${selectedConv.companyName}.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5" /> WhatsApp HR
                  </a>
                )}
              </div>

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/40 min-h-[340px]">
                {loadingMsgs && messages.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500 gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-indigo-600" /> Loading messages...
                  </div>
                ) : messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-500">
                    <p className="text-sm font-semibold text-slate-700">Say hello to start the conversation!</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Messages are delivered in real time and private to authorized participants.
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.senderUserId === currentUserId || msg.senderRole === viewerRole;
                    const timeStr = new Date(msg.createdAt).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit'
                    });
                    return (
                      <div key={msg.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[80%] sm:max-w-[72%] rounded-2xl px-4 py-2.5 text-sm shadow-xs ${
                            isMine
                              ? 'bg-indigo-600 text-white rounded-br-sm'
                              : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm'
                          }`}
                        >
                          {!isMine && msg.senderName && (
                            <p className="text-[10px] font-bold text-indigo-600 mb-0.5">{msg.senderName}</p>
                          )}
                          <p className="whitespace-pre-wrap break-words leading-relaxed text-[13px]">{msg.body}</p>
                          <div
                            className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                              isMine ? 'text-indigo-200' : 'text-slate-400'
                            }`}
                          >
                            <span>{timeStr}</span>
                            {isMine &&
                              (msg.isRead ? (
                                <CheckCheck className="w-3.5 h-3.5 text-emerald-300" aria-label="Read" />
                              ) : (
                                <Check className="w-3.5 h-3.5" aria-label="Sent" />
                              ))}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {errorMsg && (
                <div className="px-4 py-2 bg-rose-50 border-t border-rose-200 text-xs text-rose-700 font-medium">
                  {errorMsg}
                </div>
              )}

              {/* Message Composer */}
              <form onSubmit={handleSend} className="p-3 border-t border-slate-200 bg-white flex items-center gap-2">
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Type your message to HR..."
                  maxLength={2000}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || sending}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-sm flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  <span className="hidden sm:inline">Send</span>
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500">
              <MessageSquare className="w-10 h-10 text-slate-300 mb-3" />
              <p className="text-sm font-semibold text-slate-700">Select a conversation to start messaging</p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                Discuss job openings, interview timings, and role expectations directly with verified HR teams.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
