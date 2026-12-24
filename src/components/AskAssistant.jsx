import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CornerDownLeft,
  Search,
  Sparkles,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { daysBetween, formatDate, formatINR, formatINRCompact } from '../utils/format';
import { Badge, Button, Card, Modal, StatusBadge } from './ui';

export const QUICK_PROMPTS = [
  { id: 'collect', label: 'How much will we collect this month?' },
  { id: 'focus', label: 'What should I focus on today?' },
  { id: 'due_week', label: 'Payments due next week' },
  { id: 'disputes', label: 'Open disputes' },
  { id: 'broken', label: 'Broken promises' },
  { id: 'customer', label: "Trident Hardware Mart's full position" },
  { id: 'changed', label: 'What changed since yesterday?' },
];

function AnswerCard({ query, state, customerMap, metrics, navigate, onCloseCommand, onPickCustomer }) {
  const q = query.toLowerCase();

  // Detect customer match if user asks for a customer position
  const matchedCustomer = useMemo(() => {
    return state.customers.find(
      (c) =>
        q.includes(c.name.toLowerCase()) ||
        q.includes(c.id.toLowerCase()) ||
        c.name.toLowerCase().split(' ').some((w) => w.length > 4 && q.includes(w))
    );
  }, [q, state.customers]);

  const jump = (view, opts = {}) => {
    navigate(view, opts);
    onCloseCommand?.();
  };

  if (q.includes('collect') || q.includes('forecast') || q.includes('this month')) {
    const rows = [
      ['Received and matched', metrics.collectedSettled],
      ['In bank, waiting to be matched or split', metrics.unallocatedCash],
      ['Promised by 31 Dec, not yet in bank', metrics.promisedDec],
    ];
    const total = rows.reduce((s, r) => s + r[1], 0);
    return (
      <div className="space-y-3">
        <p className="text-[14px] text-ink">Expect about <strong className="tabular-nums">{formatINR(total)}</strong> in December, if every promise is kept.</p>
        <div className="rounded-xl border border-line bg-surface divide-y divide-line">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3 px-4 py-2.5 text-[13px]">
              <span>{label}</span><span className="font-semibold tabular-nums">{formatINR(value)}</span>
            </div>
          ))}
        </div>
        <p className="text-[12px] text-ink-muted">Bank money includes credits whose payer is not yet confirmed.</p>
      </div>
    );
  }

  // 1. Payments due next week
  if (q.includes('next week') || q.includes('due soon') || q.includes('this week') || q.includes('dec 31') || q.includes('promised')) {
    const dueDec = state.invoices
      .filter((i) => i.status === 'promised' && i.promiseDate && i.promiseDate >= '2026-12-22' && i.promiseDate <= '2026-12-31')
      .sort((a, b) => a.promiseDate.localeCompare(b.promiseDate));
    const earlyJan = state.invoices
      .filter((i) => i.status === 'promised' && i.promiseDate && i.promiseDate > '2026-12-31' && i.promiseDate <= '2027-01-10')
      .sort((a, b) => a.promiseDate.localeCompare(b.promiseDate));
    const totalDec = dueDec.reduce((s, i) => s + metrics.getBalance(i), 0);
    const totalJan = earlyJan.reduce((s, i) => s + metrics.getBalance(i), 0);

    return (
      <div className="space-y-4">
        <p className="text-[14px] leading-relaxed text-ink">
          <strong className="font-semibold tabular-nums">{formatINR(totalDec)}</strong> is promised between today and{' '}
          <strong>31 Dec</strong> across {dueDec.length} invoice{dueDec.length === 1 ? '' : 's'}. Another{' '}
          <strong className="font-semibold tabular-nums">{formatINR(totalJan)}</strong> is scheduled for the first week of January.
        </p>

        <div className="rounded-xl border border-line bg-surface divide-y divide-line overflow-hidden">
          {dueDec.map((inv) => {
            const cust = customerMap[inv.customerId];
            return (
              <div key={inv.id} className="flex items-center justify-between gap-3 px-4 py-3 text-[13px]">
                <div>
                  <p className="font-medium text-ink">{cust?.name} <span className="text-ink-muted font-normal">· {inv.id}</span></p>
                  <p className="text-[12px] text-ink-muted">Promised {formatDate(inv.promiseDate)}</p>
                </div>
                <span className="font-semibold text-ink tabular-nums">{formatINR(metrics.getBalance(inv))}</span>
              </div>
            );
          })}
          {earlyJan.length > 0 && (
            <div className="bg-surface-subtle px-4 py-2 text-[11.5px] font-semibold uppercase tracking-wide text-ink-muted">
              Early January preview
            </div>
          )}
          {earlyJan.map((inv) => {
            const cust = customerMap[inv.customerId];
            return (
              <div key={inv.id} className="flex items-center justify-between gap-3 px-4 py-3 text-[13px]">
                <div>
                  <p className="font-medium text-ink">{cust?.name} <span className="text-ink-muted font-normal">· {inv.id}</span></p>
                  <p className="text-[12px] text-ink-muted">Promised {formatDate(inv.promiseDate)}</p>
                </div>
                <span className="font-semibold text-ink tabular-nums">{formatINR(metrics.getBalance(inv))}</span>
              </div>
            );
          })}
        </div>

        <Button size="sm" variant="secondary" onClick={() => jump('invoices', { invoiceFilter: 'promised' })}>
          Open all promised invoices <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    );
  }

  // 2. Open disputes
  if (q.includes('dispute') || q.includes('hold') || q.includes('damage') || q.includes('credit note')) {
    const disputed = state.invoices.filter((i) => i.status === 'disputed');
    const total = disputed.reduce((s, i) => s + metrics.getBalance(i), 0);

    return (
      <div className="space-y-4">
        <p className="text-[14px] leading-relaxed text-ink">
          There are <strong>{disputed.length} open disputes</strong> holding up{' '}
          <strong className="font-semibold text-danger-text tabular-nums">{formatINR(total)}</strong>. Automated chasing is paused on all of them.
        </p>

        <div className="rounded-xl border border-line bg-surface divide-y divide-line overflow-hidden">
          {disputed.map((inv) => {
            const cust = customerMap[inv.customerId];
            const rep = state.replies.find((r) => r.invoiceIds.includes(inv.id) && r.category === 'dispute');
            return (
              <div key={inv.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-ink">
                    {cust?.name} <span className="text-ink-muted font-normal">· {inv.id}</span>
                  </p>
                  <p className="text-[12px] text-danger-text truncate">
                    {rep?.disputeReason || inv.lastAction}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-[13px] font-semibold text-ink tabular-nums">{formatINR(metrics.getBalance(inv))}</span>
                  {rep && (
                    <Button size="sm" variant="secondary" onClick={() => jump('replies', { replyId: rep.id })}>
                      Review
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // 3. Broken promises
  if (q.includes('broken') || q.includes('missed') || q.includes('overdue promise')) {
    const broken = state.invoices.filter((i) => i.status === 'broken');
    const total = broken.reduce((s, i) => s + metrics.getBalance(i), 0);

    return (
      <div className="space-y-4">
        <p className="text-[14px] leading-relaxed text-ink">
          <strong>{broken.length} invoice{broken.length === 1 ? '' : 's'}</strong> missed the promised payment date, totaling{' '}
          <strong className="font-semibold text-danger-text tabular-nums">{formatINR(total)}</strong>.
        </p>

        <div className="rounded-xl border border-line bg-surface divide-y divide-line overflow-hidden">
          {broken.map((inv) => {
            const cust = customerMap[inv.customerId];
            const missedBy = inv.promiseDate ? daysBetween(inv.promiseDate) : 0;
            return (
              <div key={inv.id} className="flex items-center justify-between gap-3 px-4 py-3 text-[13px]">
                <div>
                  <p className="font-medium text-ink">{cust?.name} <span className="text-ink-muted font-normal">· {inv.id}</span></p>
                  <p className="text-[12px] text-ink-muted">
                    Promised {formatDate(inv.promiseDate)} ({missedBy}d late) · {inv.lastAction}
                  </p>
                </div>
                <span className="font-semibold text-ink tabular-nums">{formatINR(metrics.getBalance(inv))}</span>
              </div>
            );
          })}
        </div>

        <Button size="sm" variant="primary" onClick={() => jump('invoices', { invoiceFilter: 'broken' })}>
          Start Firm follow-up on broken promises <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    );
  }

  // 4. What changed since yesterday
  if (q.includes('yesterday') || q.includes('changed') || q.includes('overnight') || q.includes('update')) {
    const recentPayments = state.payments.filter((p) => p.date === '2026-12-21');
    const recentReplies = state.replies.filter((r) => r.receivedAt === '2026-12-21');

    return (
      <div className="space-y-4">
        <p className="text-[14px] leading-relaxed text-ink">
          Since yesterday (21 Dec), <strong>{recentPayments.length} bank credits</strong> arrived (
          <strong className="tabular-nums">{formatINR(recentPayments.reduce((s, p) => s + p.amount, 0))}</strong>) and{' '}
          <strong>{recentReplies.length} customer replies</strong> came in.
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-surface p-3.5 space-y-2">
            <p className="text-[11.5px] font-semibold uppercase tracking-wide text-ink-muted">Payments received</p>
            {recentPayments.map((p) => (
              <div key={p.id} className="flex justify-between gap-2 text-[12.5px]">
                <span className="text-ink-secondary truncate">{customerMap[p.suggestedCustomerId]?.name || 'Unidentified UPI'}</span>
                <span className="font-medium text-ink tabular-nums">{formatINR(p.amount)}</span>
              </div>
            ))}
          </div>
          <div className="rounded-xl border border-line bg-surface p-3.5 space-y-2">
            <p className="text-[11.5px] font-semibold uppercase tracking-wide text-ink-muted">Key replies</p>
            {recentReplies.slice(0, 5).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => jump('replies', { replyId: r.id })}
                className="flex w-full justify-between gap-2 text-left text-[12.5px] hover:text-accent"
              >
                <span className="truncate font-medium text-ink">{customerMap[r.customerId]?.name}</span>
                <span className="text-ink-muted shrink-0 capitalize">{r.category}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 5. One customer's full position
  if (matchedCustomer || q.includes('position') || q.includes('ledger') || q.includes('summary for')) {
    const cust = matchedCustomer || state.customers.find((c) => c.id === 'trident') || state.customers[0];
    const invs = state.invoices.filter((i) => i.customerId === cust.id);
    const reps = state.replies.filter((r) => r.customerId === cust.id);
    const txns = state.payments.filter((p) => p.suggestedCustomerId === cust.id);
    const openBal = invs.reduce((s, i) => s + metrics.getBalance(i), 0);

    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[15px] font-semibold text-ink">{cust.name} — Full Position</p>
            <p className="text-[12.5px] text-ink-muted">{cust.contactName} · {cust.email} · {cust.phone}</p>
          </div>
          <select
            aria-label="Switch customer"
            value={cust.id}
            onChange={(e) => {
              const next = customerMap[e.target.value];
              if (next) onPickCustomer?.(`${next.name}'s full position`);
            }}
            className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[12px] text-ink focus:border-accent focus:outline-none"
          >
            {state.customers.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-lg border border-line bg-surface p-3">
            <p className="text-[11px] text-ink-muted">Open balance</p>
            <p className="mt-0.5 text-[15px] font-semibold text-ink tabular-nums">{formatINR(openBal)}</p>
          </div>
          <div className="rounded-lg border border-line bg-surface p-3">
            <p className="text-[11px] text-ink-muted">Invoices</p>
            <p className="mt-0.5 text-[15px] font-semibold text-ink tabular-nums">{invs.length}</p>
          </div>
          <div className="rounded-lg border border-line bg-surface p-3">
            <p className="text-[11px] text-ink-muted">Advance / CN</p>
            <p className="mt-0.5 text-[15px] font-semibold text-ink tabular-nums">
              {formatINR((cust.advanceBalance || 0) + (cust.creditNoteBalance || 0))}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-line bg-surface divide-y divide-line overflow-hidden">
          {invs.map((inv) => (
            <div key={inv.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13px]">
              <div className="flex items-center gap-2">
                <span className="font-medium text-ink">{inv.id}</span>
                <StatusBadge status={inv.status} />
                <span className="text-[12px] text-ink-muted">Due {formatDate(inv.dueDate)}</span>
              </div>
              <span className="font-semibold text-ink tabular-nums">{formatINR(metrics.getBalance(inv))}</span>
            </div>
          ))}
        </div>

        {txns.length > 0 && (
          <div className="rounded-xl border border-accent-border bg-accent-soft/40 p-3 text-[12.5px] flex items-center justify-between gap-2">
            <span>
              <strong>{txns.length} bank credit{txns.length === 1 ? '' : 's'}</strong> linked ({formatINR(txns.reduce((s, p) => s + p.amount, 0))})
            </span>
            <button
              type="button"
              onClick={() => jump('payments', { paymentId: txns[0].id })}
              className="font-medium text-accent hover:underline"
            >
              Open payment →
            </button>
          </div>
        )}

        {reps[0] && (
          <p className="text-[12.5px] text-ink-secondary">
            Latest reply ({formatDate(reps[0].receivedAt)}): &ldquo;{reps[0].text}&rdquo;
          </p>
        )}
      </div>
    );
  }

  // 6. Default / "What to focus on today"
  return (
    <div className="space-y-4">
      <p className="text-[14px] leading-relaxed text-ink">
        Start with the highest-value decisions so your December forecast stays accurate:
      </p>
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface p-3.5">
          <div>
            <p className="text-[13px] font-semibold text-ink">1. Reconcile {metrics.paymentsNeedingAction} bank credits ({formatINRCompact(metrics.unallocatedCash)})</p>
            <p className="text-[12px] text-ink-muted">Includes Sharma Traders lump sum (₹1.74L), Trident HW (₹1.67L), Bharat Glass CN offset (₹3.85L), and Ganga TDS 2%.</p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => jump('payments')}>Open</Button>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface p-3.5">
          <div>
            <p className="text-[13px] font-semibold text-ink">2. Clear {metrics.repliesNeedingReview} replies waiting on review</p>
            <p className="text-[12px] text-ink-muted">Start with Kaveri Steel conflict (INV-103) and Sai Krishna new AP email.</p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => jump('replies')}>Open</Button>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface p-3.5">
          <div>
            <p className="text-[13px] font-semibold text-ink">3. Follow up on {formatINRCompact(metrics.brokenTotal)} in broken promises</p>
            <p className="text-[12px] text-ink-muted">{[...new Set(state.invoices.filter((i) => i.status === 'broken').map((i) => customerMap[i.customerId]?.name))].join(', ')} missed committed dates.</p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => jump('invoices', { invoiceFilter: 'broken' })}>Open</Button>
        </div>
      </div>
    </div>
  );
}

export function AskView() {
  const { state, customerMap, metrics, navigate } = useAppStore();
  const [input, setInput] = useState('');
  const [history, setHistory] = useState([
    { id: 'H-0', query: 'What should I focus on today?' },
  ]);

  const submit = (text) => {
    const clean = text.trim();
    if (!clean) return;
    setHistory((prev) => [{ id: `H-${Date.now()}`, query: clean }, ...prev]);
    setInput('');
  };

  return (
    <div className="mx-auto max-w-[920px] px-4 py-6 sm:px-8 sm:py-8 space-y-6 fade-in">
      <div>
        <h1 className="text-[20px] font-semibold tracking-tight text-ink">Ask ProcWing</h1>
        <p className="mt-0.5 text-[13px] text-ink-muted">
          Ask anything about invoices, customer replies, bank matches, promises, or what changed overnight.
        </p>
      </div>

      {/* Input Card */}
      <Card className="p-3 sm:p-4 space-y-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(input);
          }}
          className="flex items-center gap-2"
        >
          <Search className="h-4 w-4 text-ink-muted shrink-0 ml-1" />
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Try: 'open disputes', 'payments due next week', or 'Kaveri Steel'…"
            className="flex-1 bg-transparent py-1.5 text-[14px] text-ink placeholder:text-ink-subtle focus:outline-none"
          />
          <Button type="submit" size="sm" variant="primary" disabled={!input.trim()}>
            Ask
            <CornerDownLeft className="h-3.5 w-3.5" />
          </Button>
        </form>

        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-line">
          {QUICK_PROMPTS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => submit(p.label)}
              className="rounded-full border border-line bg-surface-subtle px-3 py-1 text-[12px] font-medium text-ink-secondary hover:border-accent hover:text-accent hover:bg-accent-soft transition-colors"
            >
              {p.label}
            </button>
          ))}
        </div>
      </Card>

      {/* Answer History */}
      <div className="space-y-4">
        {history.map((item) => (
          <Card key={item.id} className="p-5 space-y-4">
            <div className="flex items-center gap-2 text-[12.5px] font-semibold text-accent">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{item.query}</span>
            </div>
            <AnswerCard
              query={item.query}
              state={state}
              customerMap={customerMap}
              metrics={metrics}
              navigate={navigate}
              onPickCustomer={(nextQ) => submit(nextQ)}
            />
          </Card>
        ))}
      </div>
    </div>
  );
}

export function CommandAskModal({ open, onClose }) {
  const { state, customerMap, metrics, navigate } = useAppStore();
  const [input, setInput] = useState('');
  const [activeQuery, setActiveQuery] = useState('');

  const handleAsk = (text) => {
    const clean = text.trim();
    if (!clean) return;
    setActiveQuery(clean);
    setInput('');
  };

  return (
    <Modal open={open} onClose={onClose} variant="command">
      <div className="flex flex-col max-h-[80vh]">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk(input);
          }}
          className="flex items-center gap-2.5 border-b border-line px-4 py-3.5"
        >
          <Sparkles className="h-4 w-4 text-accent shrink-0" />
          <input
            type="text"
            autoFocus
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask ProcWing anything (e.g., broken promises, Trident, disputes)…"
            className="flex-1 bg-transparent text-[14px] text-ink placeholder:text-ink-subtle focus:outline-none"
          />
          <kbd className="hidden sm:inline rounded border border-line bg-surface-subtle px-1.5 py-0.5 text-[10.5px] text-ink-muted">
            ESC
          </kbd>
        </form>

        <div className="overflow-y-auto p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleAsk(p.label)}
                className="rounded-full border border-line bg-surface-subtle px-3 py-1 text-[12px] font-medium text-ink-secondary hover:border-accent hover:text-accent hover:bg-accent-soft transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>

          {activeQuery && (
            <div className="border-t border-line pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <Badge tone="accent">{activeQuery}</Badge>
                <button
                  type="button"
                  onClick={() => { onClose(); navigate('ask'); }}
                  className="text-[12px] font-medium text-accent hover:underline"
                >
                  Open full Ask view →
                </button>
              </div>
              <AnswerCard
                query={activeQuery}
                state={state}
                customerMap={customerMap}
                metrics={metrics}
                navigate={navigate}
                onCloseCommand={onClose}
                onPickCustomer={(nextQ) => handleAsk(nextQ)}
              />
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
