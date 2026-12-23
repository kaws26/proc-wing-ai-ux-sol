import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Languages,
  Landmark,
  Mail,
  Search,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { formatDate, formatINR, classNames } from '../utils/format';
import { Badge, Button, Card } from '../components/ui';

const TABS = [
  { id: 'review', label: 'Needs Meera' },
  { id: 'promise', label: 'Promises' },
  { id: 'dispute', label: 'Disputes' },
  { id: 'paid', label: 'Already paid' },
  { id: 'all', label: 'All' },
];

export default function RepliesView() {
  const {
    state,
    customerMap,
    selectedReplyId,
    setSelectedReplyId,
    resolveReply,
    navigate,
    showToast,
  } = useAppStore();

  const [tab, setTab] = useState('review');
  const [query, setQuery] = useState('');

  // Editable panel state for selected reply
  const [draftCategory, setDraftCategory] = useState('unsure');
  const [draftDate, setDraftDate] = useState('');
  const [draftReason, setDraftReason] = useState('');
  const [learnChecked, setLearnChecked] = useState(true);
  const [learnText, setLearnText] = useState('');
  const [approveContactChange, setApproveContactChange] = useState(false);

  const filtered = useMemo(() => {
    return state.replies
      .filter((r) => {
        if (tab === 'review') return r.needsReview && r.status === 'pending' && r.category === 'dispute';
        if (tab !== 'all') return r.category === tab;
        return true;
      })
      .filter((r) => {
        if (!query.trim()) return true;
        const q = query.toLowerCase();
        const cust = customerMap[r.customerId];
        return (
          cust?.name.toLowerCase().includes(q) ||
          r.text.toLowerCase().includes(q) ||
          r.invoiceIds.some((id) => id.toLowerCase().includes(q)) ||
          r.agentSummary.toLowerCase().includes(q)
        );
      });
  }, [state.replies, tab, query, customerMap]);

  const counts = useMemo(() => ({
    review: state.replies.filter((r) => r.needsReview && r.status === 'pending' && r.category === 'dispute').length,
    promise: state.replies.filter((r) => r.category === 'promise').length,
    dispute: state.replies.filter((r) => r.category === 'dispute').length,
    paid: state.replies.filter((r) => r.category === 'paid').length,
    all: state.replies.length,
  }), [state.replies]);

  // If deep-linked from Today or Ask, make sure the tab includes that reply
  useEffect(() => {
    if (!selectedReplyId) return;
    const target = state.replies.find((r) => r.id === selectedReplyId);
    if (!target) return;
    if (tab === 'review' && !(target.needsReview && target.status === 'pending' && target.category === 'dispute')) {
      setTab(target.category === 'unsure' ? 'all' : target.category);
    }
  }, [selectedReplyId, state.replies]);

  const activeReply = useMemo(() => {
    if (selectedReplyId) {
      const found = filtered.find((r) => r.id === selectedReplyId);
      if (found) return found;
      const anyFound = state.replies.find((r) => r.id === selectedReplyId);
      if (anyFound && tab === 'all') return anyFound;
    }
    return filtered[0] || null;
  }, [filtered, selectedReplyId, state.replies, tab]);

  useEffect(() => {
    if (!activeReply) return;
    setDraftCategory(activeReply.category);
    setDraftDate(activeReply.extractedPromiseDate || '');
    setDraftReason(activeReply.disputeReason || '');
    setApproveContactChange(false);
    if (activeReply.suggestedEmailUpdate) {
      const cust = customerMap[activeReply.customerId];
      setLearnText(`Always email ${cust?.name || 'customer'} at ${activeReply.suggestedEmailUpdate}.`);
      setLearnChecked(true);
    } else if (activeReply.translation) {
      setLearnText('Treat Hinglish "kal tak ho jayega" as Promise to Pay (next day).');
      setLearnChecked(true);
    } else {
      setLearnText('');
      setLearnChecked(false);
    }
  }, [activeReply?.id]);

  const activeCust = activeReply ? customerMap[activeReply.customerId] : null;
  const linkedPayment = activeReply?.linkedPaymentId
    ? state.payments.find((p) => p.id === activeReply.linkedPaymentId)
    : null;
  const conflictReply = activeReply?.conflictWith
    ? state.replies.find((r) => r.id === activeReply.conflictWith)
    : null;

  const handleConfirm = () => {
    if (!activeReply) return;
    resolveReply({
      replyId: activeReply.id,
      category: draftCategory,
      promiseDate: draftDate,
      disputeReason: draftReason,
      pauseInvoice: draftCategory === 'dispute' || activeReply.text.toLowerCase().includes('unsubscribe') || activeReply.text.toLowerCase().includes('stop emailing'),
      learnRule: learnChecked && learnText.trim() ? learnText.trim() : undefined,
      emailUpdate: approveContactChange ? activeReply.suggestedEmailUpdate || undefined : undefined,
      customerUpdate: approveContactChange ? activeReply.suggestedCustomerUpdate || undefined : undefined,
    });
  };

  return (
    <div className="flex h-[calc(100vh-3.5rem)] lg:h-screen flex-col fade-in">
      {/* Header + Tabs */}
      <div className="border-b border-line bg-surface px-4 pt-5 sm:px-8 shrink-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-[20px] font-semibold tracking-tight text-ink">Customer replies</h1>
            <p className="mt-0.5 text-[13px] text-ink-muted">
              Review promises, disputes, payment claims, and messages ProcWing isn&apos;t sure about.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search customer, INV, text…"
              className="w-full rounded-lg border border-line bg-surface-subtle py-1.5 pl-8 pr-3 text-[13px] text-ink placeholder:text-ink-subtle focus:border-accent focus:bg-surface focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 flex gap-5 overflow-x-auto" role="tablist" aria-label="Reply categories">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={classNames(
                'tab-btn shrink-0 pb-2.5 text-[13px] font-medium transition-colors',
                tab === t.id ? 'text-ink' : 'text-ink-muted hover:text-ink-secondary'
              )}
            >
              {t.label}{' '}
              <span className="ml-1 text-[11.5px] tabular-nums text-ink-subtle">
                {counts[t.id]}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Master-Detail Split */}
      <div className="flex flex-1 min-h-0 flex-col md:flex-row">
        {/* Left List */}
        <div className="w-full md:w-[340px] lg:w-[380px] shrink-0 overflow-y-auto border-b md:border-b-0 md:border-r border-line bg-surface divide-y divide-line max-h-[42vh] md:max-h-none">
          {filtered.length === 0 ? (
            <div className="p-8 text-center">
              <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-600" />
              <p className="mt-2 text-[13.5px] font-medium text-ink">No replies here</p>
              <p className="mt-1 text-[12.5px] text-ink-muted">Try another tab or clear your search.</p>
            </div>
          ) : (
            filtered.map((rep) => {
              const cust = customerMap[rep.customerId];
              const isSelected = activeReply?.id === rep.id;
              const catBadge =
                rep.conflictWith
                  ? { tone: 'danger', label: 'Conflict' }
                  : rep.category === 'dispute'
                  ? { tone: 'danger', label: 'Dispute' }
                  : rep.category === 'promise'
                  ? { tone: 'info', label: 'Promise' }
                  : rep.category === 'paid'
                  ? { tone: 'ok', label: 'Already paid' }
                  : { tone: 'warn', label: rep.confidence === 'low' ? 'Unsure' : 'Action needed' };

              return (
                <button
                  key={rep.id}
                  type="button"
                  onClick={() => setSelectedReplyId(rep.id)}
                  className={classNames(
                    'w-full px-4 py-3.5 text-left transition-colors block',
                    isSelected ? 'bg-accent-soft/60' : 'hover:bg-surface-subtle'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13.5px] font-medium text-ink truncate">
                      {cust?.name}
                    </span>
                    <span className="text-[11.5px] text-ink-muted shrink-0 tabular-nums">
                      {formatDate(rep.receivedAt)}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2 flex-wrap">
                    <Badge tone={catBadge.tone}>{catBadge.label}</Badge>
                    <span className="text-[11.5px] text-ink-muted tabular-nums">
                      {rep.invoiceIds.join(', ')}
                    </span>
                    {rep.status === 'confirmed' && (
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-ok-text">
                        <Check className="h-3 w-3" /> {rep.needsReview ? 'Confirmed' : 'Agent handled'}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-[12.5px] text-ink-secondary line-clamp-2">
                    &ldquo;{rep.text}&rdquo;
                  </p>
                </button>
              );
            })
          )}
        </div>

        {/* Right Detail Pane */}
        <div className="flex-1 overflow-y-auto bg-canvas p-4 sm:p-7">
          {!activeReply ? (
            <div className="flex h-full items-center justify-center text-[13.5px] text-ink-muted">
              Select a reply to inspect what the customer wrote and confirm how ProcWing should act.
            </div>
          ) : (
            <div className="mx-auto max-w-[680px] space-y-5">
              {/* Reply Header */}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[18px] font-semibold text-ink">{activeCust?.name}</h2>
                    {activeReply.invoiceIds.map((invId) => (
                      <Badge key={invId} tone="neutral">{invId}</Badge>
                    ))}
                  </div>
                  <p className="mt-0.5 text-[12.5px] text-ink-muted">
                    From {activeCust?.contactName} ({activeCust?.email}) · {formatDate(activeReply.receivedAt)}
                  </p>
                </div>
                <Badge
                  tone={
                    activeReply.confidence === 'high'
                      ? 'ok'
                      : activeReply.confidence === 'medium'
                      ? 'info'
                      : 'warn'
                  }
                  dot
                >
                  {activeReply.confidence === 'high'
                    ? 'High confidence'
                    : activeReply.confidence === 'medium'
                    ? 'Medium confidence'
                    : 'Needs your call'}
                </Badge>
              </div>

              {/* Conflict Banner */}
              {conflictReply && (
                <div className="flex items-start gap-2.5 rounded-xl border border-danger-border bg-danger-bg px-4 py-3 text-[13px] text-danger-text">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium">Conflicting reply on the same invoice</p>
                    <p className="mt-0.5 text-[12.5px] opacity-90">
                      Another message from {activeCust?.name} says: &ldquo;{conflictReply.text}&rdquo;
                    </p>
                  </div>
                </div>
              )}

              {/* Original Email Bubble */}
              <Card className="p-5">
                <div className="flex items-center gap-2 text-[12px] font-medium text-ink-muted">
                  <Mail className="h-3.5 w-3.5" />
                  What the customer wrote
                </div>
                <p className="mt-2.5 text-[15px] leading-relaxed text-ink">
                  &ldquo;{activeReply.text}&rdquo;
                </p>
                {activeReply.translation && (
                  <div className="mt-3 flex items-start gap-2 rounded-lg bg-accent-soft px-3 py-2 text-[12.5px] text-accent">
                    <Languages className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{activeReply.translation}</span>
                  </div>
                )}
              </Card>

              {/* Linked Bank Payment Callout */}
              {linkedPayment && (
                <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between border-accent-border bg-accent-soft/40">
                  <div className="flex items-start gap-2.5">
                    <Landmark className="h-4 w-4 text-accent shrink-0 mt-0.5" />
                    <div className="text-[12.5px]">
                      <p className="font-medium text-ink">
                        Related bank credit found: {formatINR(linkedPayment.amount)} ({formatDate(linkedPayment.date)})
                      </p>
                      <p className="text-ink-secondary">{linkedPayment.narration}</p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => navigate('payments', { paymentId: linkedPayment.id })}
                  >
                    Open payment
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Card>
              )}

              {/* Agent Read + Editable Classification */}
              <Card className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-1.5 text-[12px] font-semibold text-accent uppercase tracking-wide">
                      <Sparkles className="h-3.5 w-3.5" />
                      ProcWing&apos;s reading
                    </p>
                    <p className="mt-1 text-[14px] font-medium text-ink">{activeReply.agentSummary}</p>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-ink-secondary">
                      {activeReply.agentReasoning}
                    </p>
                  </div>
                </div>

                <div className="border-t border-line pt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">
                      Classify reply as
                    </label>
                    <select
                      value={draftCategory}
                      onChange={(e) => setDraftCategory(e.target.value)}
                      className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink focus:border-accent focus:outline-none"
                    >
                      <option value="promise">Promise to pay</option>
                      <option value="dispute">Dispute / hold</option>
                      <option value="paid">Already paid claim</option>
                      <option value="unsure">Other / needs follow-up</option>
                    </select>
                  </div>

                  {draftCategory === 'promise' && (
                    <div>
                      <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">
                        Promised payment date
                      </label>
                      <input
                        type="date"
                        value={draftDate}
                        onChange={(e) => setDraftDate(e.target.value)}
                        className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink tabular-nums focus:border-accent focus:outline-none"
                      />
                    </div>
                  )}

                  {draftCategory === 'dispute' && (
                    <div>
                      <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">
                        Dispute reason
                      </label>
                      <input
                        type="text"
                        value={draftReason}
                        onChange={(e) => setDraftReason(e.target.value)}
                        placeholder="e.g., Damaged goods, PO rate mismatch"
                        className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink focus:border-accent focus:outline-none"
                      />
                    </div>
                  )}

              {(activeReply.suggestedEmailUpdate || activeReply.suggestedCustomerUpdate) && (
                    <div className="sm:col-span-2 flex items-center gap-2 rounded-lg border border-info-border bg-info-bg px-3 py-2.5 text-[12.5px] text-info-text">
                      <UserCheck className="h-4 w-4 shrink-0" />
                  <div className="flex-1"><p><strong>Approval required.</strong> Proposed update: <strong>{[activeReply.suggestedEmailUpdate && `email ${activeReply.suggestedEmailUpdate}`, activeReply.suggestedCustomerUpdate && Object.entries(activeReply.suggestedCustomerUpdate).map(([key, value]) => `${key} ${value}`).join(', ')].filter(Boolean).join(' · ')}</strong>.</p><label className="mt-2 flex cursor-pointer items-center gap-2 font-medium"><input type="checkbox" checked={approveContactChange} onChange={(e) => setApproveContactChange(e.target.checked)} className="h-4 w-4 rounded accent-accent" />I approve updating {activeCust?.name}&apos;s customer record</label></div>
                    </div>
                  )}
                </div>

                {/* Optional Remember / Teach Agent */}
                <div className="rounded-lg border border-line bg-surface-subtle p-3.5 space-y-2">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={learnChecked}
                      onChange={(e) => setLearnChecked(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-line-strong accent-accent"
                    />
                    <span className="text-[13px] font-medium text-ink">
                      Remember this pattern in Agent Memory
                    </span>
                  </label>
                  {learnChecked && (
                    <input
                      type="text"
                      value={learnText}
                      onChange={(e) => setLearnText(e.target.value)}
                      placeholder="Write a plain-English rule (e.g., Treat 'kal tak' as next-day promise)"
                      className="w-full rounded-lg border border-line bg-surface px-3 py-1.5 text-[12.5px] text-ink focus:border-accent focus:outline-none"
                    />
                  )}
                </div>

                {/* Action Row */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <Button
                    variant="ghost"
                    onClick={() => showToast(`Drafted acknowledgment reply to ${activeCust?.name}`)}
                  >
                    Draft reply email
                  </Button>
                  <div className="flex items-center gap-2">
                    <Button variant="secondary" onClick={() => navigate('invoices', { invoiceFilter: 'all' })}>
                      View customer bills
                    </Button>
                    <Button variant="primary" disabled={(activeReply.suggestedEmailUpdate || activeReply.suggestedCustomerUpdate) && !approveContactChange} onClick={handleConfirm}>
                      <CheckCircle2 className="h-4 w-4" />
                      {activeReply.suggestedEmailUpdate || activeReply.suggestedCustomerUpdate ? 'Approve change & confirm reply' : activeReply.status === 'confirmed' ? 'Save update' : 'Confirm & apply'}
                    </Button>
                  </div>
                </div>
              </Card>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
