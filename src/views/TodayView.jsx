import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  MessageSquareText,
  Landmark,
  Play,
  Sparkles,
  CalendarClock,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { OVERNIGHT_DIGEST } from '../data/seed';
import { formatINR, formatINRCompact, formatDate, classNames } from '../utils/format';
import { Badge, Button, Card } from '../components/ui';

export default function TodayView() {
  const { state, customerMap, metrics, navigate } = useAppStore();
  const [filter, setFilter] = useState('all');
  const [digestOpen, setDigestOpen] = useState(true);

  const decisionItems = useMemo(() => {
    const items = [];

    // 1. Conflicting or high-value payments needing split/match
    state.payments.forEach((p) => {
      if (p.status === 'needs_split') {
        const cust = customerMap[p.suggestedCustomerId];
        items.push({
          id: `pay-${p.id}`,
          kind: 'payments',
          priority: 1,
          title: cust ? `${cust.name} — split ${formatINR(p.amount)}` : `Split payment ${formatINR(p.amount)}`,
          subtitle: p.matchReason,
          meta: `${p.id} · ${formatDate(p.date)}`,
          badge: {
            tone: p.presetMode === 'tds' ? 'info' : p.presetMode === 'credit_note' ? 'warn' : 'accent',
            label:
              p.presetMode === 'tds'
                ? 'TDS 2% detected'
                : p.presetMode === 'credit_note'
                ? 'Credit note offset'
                : p.presetMode === 'part'
                ? 'Part payment'
                : 'Lump sum split',
          },
          amount: p.amount,
          actionLabel: 'Review split',
          onOpen: () => navigate('payments', { paymentId: p.id }),
        });
      } else if (p.status === 'needs_match') {
        const cust = customerMap[p.suggestedCustomerId];
        items.push({
          id: `pay-${p.id}`,
          kind: 'payments',
          priority: p.confidence === 'low' ? 1 : 2,
          title: cust
            ? `Confirm payer: ${p.aliasCandidate || p.narration}`
            : `Unidentified credit — ${formatINR(p.amount)}`,
          subtitle: p.matchReason,
          meta: `${p.id} · ${formatDate(p.date)}`,
          badge: {
            tone: p.confidence === 'low' ? 'warn' : 'info',
            label: p.confidence === 'low' ? 'Needs your call' : 'Alias match',
          },
          amount: p.amount,
          actionLabel: cust ? 'Confirm match' : 'Assign payer',
          onOpen: () => navigate('payments', { paymentId: p.id }),
        });
      }
    });

    // 2. Replies needing review
    state.replies.forEach((r) => {
      // Routine acknowledgments, promises, and contact details are handled by
      // the agent. Only disputes that need a human decision enter this queue.
      if (!r.needsReview || r.status !== 'pending' || r.category !== 'dispute') return;
      const cust = customerMap[r.customerId];
      const isConflict = Boolean(r.conflictWith);
      items.push({
        id: `rep-${r.id}`,
        kind: r.category === 'dispute' ? 'disputes' : 'replies',
        priority: isConflict ? 0 : r.category === 'dispute' ? 1 : 2,
        title: `${cust?.name || 'Customer'} · ${r.invoiceIds.join(', ')}`,
        subtitle: r.agentSummary,
        meta: `Reply · ${formatDate(r.receivedAt)}`,
        badge: isConflict
          ? { tone: 'danger', label: 'Conflict' }
          : r.suggestedEmailUpdate
          ? { tone: 'info', label: 'Contact update' }
          : r.translation
          ? { tone: 'accent', label: 'Hinglish reply' }
          : r.confidence === 'low'
          ? { tone: 'warn', label: 'Agent unsure' }
          : { tone: 'neutral', label: 'Needs review' },
        actionLabel: 'Review reply',
        onOpen: () => navigate('replies', { replyId: r.id }),
      });
    });

    // The playbook runs through its three email steps automatically. Escalate
    // to Meera only when the final step has gone out and the balance is open.
    state.invoices.forEach((inv) => {
      if (inv.status === 'settled' || inv.status === 'disputed' || (inv.stepReached || 0) < 3) return;
      const cust = customerMap[inv.customerId];
      items.push({
        id: `final-${inv.id}`,
        kind: 'disputes',
        priority: 1,
        title: `${cust?.name || 'Customer'} · ${inv.id}`,
        subtitle: `All 3 playbook emails sent; ${formatINR(metrics.getBalance(inv))} is still unpaid.`,
        meta: 'Final step complete',
        badge: { tone: 'warn', label: 'Needs next action' },
        actionLabel: 'Review invoice',
        onOpen: () => navigate('invoices', { invoiceFilter: 'all' }),
      });
    });

    return items.sort((a, b) => a.priority - b.priority);
  }, [state.payments, state.replies, state.invoices, customerMap, metrics.brokenTotal, navigate]);

  const counts = {
    all: decisionItems.length,
    payments: decisionItems.filter((d) => d.kind === 'payments').length,
    replies: decisionItems.filter((d) => d.kind === 'replies').length,
    disputes: decisionItems.filter((d) => d.kind === 'disputes').length,
  };

  const visibleItems = filter === 'all' ? decisionItems : decisionItems.filter((d) => d.kind === filter);
  const topVisible = visibleItems.slice(0, 10);

  // Manager collection forecast bar segments
  const forecastBase = Math.max(metrics.totalBilled, 1);
  const pctCollected = (metrics.collectedSettled / forecastBase) * 100;
  const pctInBank = (metrics.unallocatedCash / forecastBase) * 100;
  const pctPromisedDec = (metrics.promisedDec / forecastBase) * 100;
  const pctPromisedJan = (metrics.promisedJan / forecastBase) * 100;
  const pctDisputed = (metrics.disputedTotal / forecastBase) * 100;

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-6 sm:px-8 sm:py-8 space-y-7 fade-in">
      {/* Calm Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[12.5px] font-medium text-ink-muted">Tuesday, 22 December 2026</p>
          <h1 className="mt-1 text-[24px] font-semibold tracking-tight text-ink">
            Good morning, Meera
          </h1>
          <p className="mt-1 text-[14px] text-ink-secondary">
            ProcWing handled 15 routine items overnight.{' '}
            <span className="font-medium text-ink">{metrics.totalNeedsMeera} decisions</span> need your input today.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => navigate('ask')}>
            <Sparkles className="h-3.5 w-3.5 text-accent" />
            Ask ProcWing
          </Button>
          <Button variant="primary" onClick={() => navigate('invoices', { invoiceFilter: 'not_started' })}>
            <Play className="h-3.5 w-3.5" />
            Start follow-ups
          </Button>
        </div>
      </div>

      {/* 4 Restrained KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-2">
        <Card className="p-4 sm:p-5">
          <p className="text-[12px] font-medium text-ink-muted">Collected & matched</p>
          <p className="mt-1.5 text-[22px] font-semibold tracking-tight text-ink tabular-nums">
            {formatINRCompact(metrics.collectedSettled)}
          </p>
          <p className="mt-1 text-[12px] text-ok-text tabular-nums">
            +{formatINRCompact(metrics.unallocatedCash)} in bank pending split
          </p>
        </Card>

        <Card className="p-4 sm:p-5">
          <p className="text-[12px] font-medium text-ink-muted">Promised by 31 Dec</p>
          <p className="mt-1.5 text-[22px] font-semibold tracking-tight text-ink tabular-nums">
            {formatINRCompact(metrics.promisedDec)}
          </p>
          <p className="mt-1 text-[12px] text-ink-muted tabular-nums">
            {formatINRCompact(metrics.promisedJan)} more scheduled for Jan
          </p>
        </Card>

        <Card className="p-4 sm:p-5">
          <p className="text-[12px] font-medium text-ink-muted">Disputed / held</p>
          <p className="mt-1.5 text-[22px] font-semibold tracking-tight text-ink tabular-nums">
            {formatINRCompact(metrics.disputedTotal)}
          </p>
          <p className="mt-1 text-[12px] text-danger-text">
            {metrics.disputesOpen} open disputes paused
          </p>
        </Card>

        <Card className="p-4 sm:p-5">
          <p className="text-[12px] font-medium text-ink-muted">Needs your decision</p>
          <p className="mt-1.5 text-[22px] font-semibold tracking-tight text-accent tabular-nums">
            {metrics.totalNeedsMeera}
          </p>
          <p className="mt-1 text-[12px] text-ink-muted">
            {metrics.repliesNeedingReview} replies · {metrics.paymentsNeedingAction} payments
          </p>
        </Card>
      </div>

      {/* Manager Question Snapshot — Collection Forecast Bar */}
      <Card className="p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[13.5px] font-semibold text-ink">December collection outlook</h2>
            <p className="text-[12.5px] text-ink-muted">
              A quick snapshot for your manager — {formatINR(metrics.totalBilled)} total receivables tracked.
            </p>
          </div>
          <div className="text-left sm:text-right">
            <span className="text-[12px] text-ink-muted">Likely Dec total </span>
            <span className="text-[15px] font-semibold text-ink tabular-nums">
              {formatINR(metrics.collectedSettled + metrics.unallocatedCash + metrics.promisedDec)}
            </span>
          </div>
        </div>

        <div className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-surface-muted">
          <div style={{ width: `${pctCollected}%` }} className="bg-emerald-600 transition-all duration-300" title="Matched" />
          <div style={{ width: `${pctInBank}%` }} className="bg-accent transition-all duration-300" title="In bank pending split" />
          <div style={{ width: `${pctPromisedDec}%` }} className="bg-blue-500 transition-all duration-300" title="Promised by 31 Dec" />
          <div style={{ width: `${pctPromisedJan}%` }} className="bg-blue-200 transition-all duration-300" title="Promised Jan" />
          <div style={{ width: `${pctDisputed}%` }} className="bg-rose-400 transition-all duration-300" title="Disputed" />
        </div>

        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[12px] text-ink-secondary tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            Matched <strong className="font-medium text-ink">{formatINRCompact(metrics.collectedSettled)}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-accent" />
            In bank (unsplit) <strong className="font-medium text-ink">{formatINRCompact(metrics.unallocatedCash)}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-blue-500" />
            Promised Dec <strong className="font-medium text-ink">{formatINRCompact(metrics.promisedDec)}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-blue-200" />
            Promised Jan <strong className="font-medium text-ink">{formatINRCompact(metrics.promisedJan)}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-rose-400" />
            Disputed <strong className="font-medium text-ink">{formatINRCompact(metrics.disputedTotal)}</strong>
          </span>
        </div>
      </Card>

      {/* Main Split: Needs Your Decision + Side Context */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Priority Decision Queue */}
        <div className="lg:col-span-2 space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-[15px] font-semibold text-ink">Your decisions</h2><p className="text-[12px] text-ink-muted">Resolve exceptions; ProcWing continues routine work.</p>
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter decisions">
              {[
                { id: 'all', label: `All (${counts.all})` },
                { id: 'payments', label: `Payments (${counts.payments})` },
                { id: 'replies', label: `Replies (${counts.replies})` },
                { id: 'disputes', label: `Disputes & risks (${counts.disputes})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === t.id}
                  onClick={() => setFilter(t.id)}
                  className={classNames(
                    'rounded-full px-3 py-1 text-[12px] font-medium border transition-colors',
                    filter === t.id
                      ? 'bg-ink text-white border-ink'
                      : 'bg-surface text-ink-secondary border-line hover:bg-surface-subtle'
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <Card className="divide-y divide-line overflow-hidden">
            {topVisible.length === 0 ? (
              <div className="p-10 text-center">
                <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-600" />
                <p className="mt-2 text-[14px] font-medium text-ink">All caught up in this queue</p>
                <p className="mt-1 text-[13px] text-ink-muted">Nothing waiting on your decision right now.</p>
              </div>
            ) : (
              topVisible.map((item) => (
                <div
                  key={item.id}
                  className="group flex flex-col gap-3 border-l-2 border-transparent p-4 transition-colors hover:border-accent hover:bg-surface-subtle sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={item.badge.tone}>{item.badge.label}</Badge>
                      <span className="text-[12px] text-ink-muted">{item.meta}</span>
                    </div>
                    <p className="text-[14px] font-medium text-ink truncate">{item.title}</p>
                    <p className="text-[12.5px] text-ink-secondary line-clamp-2">{item.subtitle}</p>
                  </div>
                  <div className="shrink-0 flex items-center gap-2">
                    <Button variant="primary" size="sm" onClick={item.onOpen}>
                      {item.actionLabel}
                      <ArrowRight className="h-3.5 w-3.5 text-ink-muted group-hover:translate-x-0.5 transition-transform" />
                    </Button>
                  </div>
                </div>
              ))
            )}
            {visibleItems.length > topVisible.length && (
              <div className="flex items-center justify-between px-4 py-3 bg-surface-subtle text-[12.5px] text-ink-secondary">
                <span>Showing top {topVisible.length} of {visibleItems.length} items</span>
                <button
                  type="button"
                  onClick={() => navigate(filter === 'payments' ? 'payments' : 'replies')}
                  className="font-medium text-accent hover:underline"
                >
                  View full queue →
                </button>
              </div>
            )}
          </Card>
        </div>

        {/* Right Column: Handled Overnight + Coming Due */}
        <div className="space-y-5">
          {/* Handled overnight digest */}
          <Card className="overflow-hidden">
            <button
              type="button"
              onClick={() => setDigestOpen((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-surface-subtle transition-colors"
            >
              <div>
                <h2 className="text-[13.5px] font-semibold text-ink">Handled overnight</h2>
                <p className="text-[12px] text-ink-muted">What ProcWing already took care of</p>
              </div>
              {digestOpen ? (
                <ChevronUp className="h-4 w-4 text-ink-muted" />
              ) : (
                <ChevronDown className="h-4 w-4 text-ink-muted" />
              )}
            </button>
            {digestOpen && (
              <div className="border-t border-line divide-y divide-line">
                {OVERNIGHT_DIGEST.map((d) => {
                  const Icon =
                    d.type === 'payment'
                      ? Landmark
                      : d.type === 'reply'
                      ? MessageSquareText
                      : d.type === 'pause'
                      ? AlertCircle
                      : CheckCircle2;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => navigate(d.targetView)}
                      className="flex w-full items-start gap-2.5 px-4 py-3 text-left hover:bg-surface-subtle transition-colors"
                    >
                      <Icon className="h-4 w-4 text-accent shrink-0 mt-0.5" />
                      <span className="text-[12.5px] leading-snug text-ink-secondary">{d.text}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Coming up this week */}
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-ink-muted" />
                <h2 className="text-[13.5px] font-semibold text-ink">Promised next 10 days</h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('ask')}
                className="text-[12px] font-medium text-accent hover:underline"
              >
                Ask details
              </button>
            </div>
            <div className="space-y-2.5">
              {state.invoices
                .filter((i) => i.status === 'promised' && i.promiseDate && i.promiseDate <= '2026-12-31')
                .sort((a, b) => a.promiseDate.localeCompare(b.promiseDate))
                .slice(0, 5)
                .map((inv) => {
                  const cust = customerMap[inv.customerId];
                  return (
                    <div key={inv.id} className="flex items-center justify-between gap-2 text-[12.5px]">
                      <div className="min-w-0">
                        <p className="font-medium text-ink truncate">{cust?.name}</p>
                        <p className="text-ink-muted">
                          {inv.id} · Due {formatDate(inv.promiseDate)}
                        </p>
                      </div>
                      <span className="font-medium text-ink tabular-nums shrink-0">
                        {formatINR(metrics.getBalance(inv))}
                      </span>
                    </div>
                  );
                })}
            </div>
          </Card>

          {/* Quick Jump: Unstarted follow-ups */}
          {metrics.followupsReady > 0 && (
            <Card className="p-4 bg-accent-soft/50 border-accent-border">
              <p className="text-[13px] font-medium text-ink">
                {metrics.followupsReady} overdue invoices have no active follow-up
              </p>
              <p className="mt-1 text-[12.5px] text-ink-secondary">
                Select individual bills or start a group sequence in one click.
              </p>
              <Button
                size="sm"
                variant="primary"
                className="mt-3"
                onClick={() => navigate('invoices', { invoiceFilter: 'not_started' })}
              >
                Review & start
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

