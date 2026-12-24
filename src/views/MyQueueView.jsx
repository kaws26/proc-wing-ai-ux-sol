import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowUpRight, CheckCircle2, Clock3, Landmark, Mail, PencilLine, Sparkles } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { daysBetween, formatDate, formatINR } from '../utils/format';
import { Badge, Button, Card } from '../components/ui';

const FILTERS = [
  { id: 'all', label: 'All work' },
  { id: 'payments', label: 'Payments' },
  { id: 'disputes', label: 'Disputes' },
  { id: 'replies', label: 'Replies' },
  { id: 'customers', label: 'Customer changes' },
  { id: 'escalations', label: 'After 3 emails' },
];

export default function MyQueueView() {
  const { state, customerMap, metrics, navigate } = useAppStore();
  const [filter, setFilter] = useState('all');

  const items = useMemo(() => {
    const result = [];
    state.payments.forEach((payment) => {
      if (!['needs_match', 'needs_split'].includes(payment.status)) return;
      const customer = customerMap[payment.suggestedCustomerId];
      result.push({
        id: payment.id,
        type: 'payments',
        title: payment.status === 'needs_split' ? `Split payment · ${customer?.name || 'Unassigned payer'}` : `Confirm payer · ${customer?.name || payment.narration}`,
        detail: payment.matchReason,
        amount: payment.amount,
        date: payment.date,
        urgency: payment.confidence === 'low' ? 'Check payer' : payment.status === 'needs_split' ? 'Allocate' : 'Confirm',
        tone: payment.confidence === 'low' ? 'warn' : 'accent',
        action: payment.status === 'needs_split' ? 'Review split' : customer ? 'Confirm payer' : 'Assign payer',
        open: () => navigate('payments', { paymentId: payment.id }),
        icon: Landmark,
      });
    });

    state.replies.forEach((reply) => {
      if (reply.status === 'pending' && (reply.suggestedEmailUpdate || reply.suggestedCustomerUpdate)) {
        const customer = customerMap[reply.customerId];
        const changes = [
          reply.suggestedEmailUpdate && `Email → ${reply.suggestedEmailUpdate}`,
          reply.suggestedCustomerUpdate && Object.entries(reply.suggestedCustomerUpdate).map(([key, value]) => `${key} → ${value}`).join(', '),
        ].filter(Boolean).join(' · ');
        result.push({
          id: `contact-${reply.id}`,
          type: 'customers',
          title: `${customer?.name || 'Customer'} · contact change requested`,
          detail: changes,
          date: reply.receivedAt,
          urgency: 'Approval required',
          tone: 'warn',
          action: 'Review change',
          open: () => navigate('replies', { replyId: reply.id }),
          icon: PencilLine,
        });
      }
      if (!reply.needsReview || reply.status !== 'pending' || reply.suggestedEmailUpdate || reply.suggestedCustomerUpdate) return;
      const isDispute = reply.category === 'dispute';
      const customer = customerMap[reply.customerId];
      result.push({
        id: reply.id,
        type: isDispute ? 'disputes' : 'replies',
        title: `${customer?.name || 'Customer'} · ${reply.invoiceIds.join(', ')}`,
        detail: reply.agentSummary,
        amount: reply.extractedAmount,
        date: reply.receivedAt,
        urgency: reply.conflictWith ? 'Conflicting replies' : isDispute ? 'Needs decision' : 'Check reading',
        tone: isDispute ? 'danger' : 'warn',
        action: isDispute ? 'Resolve dispute' : 'Review reply',
        open: () => navigate('replies', { replyId: reply.id }),
        icon: AlertTriangle,
      });
    });

    state.invoices.forEach((invoice) => {
      if (invoice.status === 'settled' || invoice.status === 'disputed' || (invoice.stepReached || 0) < 3) return;
      const customer = customerMap[invoice.customerId];
      result.push({
        id: invoice.id,
        type: 'escalations',
        title: `${customer?.name || 'Customer'} · ${invoice.id}`,
        detail: 'All three playbook emails have been sent. The balance is still unpaid.',
        amount: metrics.getBalance(invoice),
        date: invoice.dueDate,
        urgency: `${daysBetween(invoice.dueDate)} days overdue`,
        tone: 'warn',
        action: 'Review invoice',
        open: () => navigate('invoices', { invoiceId: invoice.id }),
        icon: Mail,
      });
    });
    return result.sort((a, b) => (a.tone === 'danger' ? -1 : b.tone === 'danger' ? 1 : (a.date || '').localeCompare(b.date || '')));
  }, [state.payments, state.replies, state.invoices, customerMap, metrics, navigate]);

  const visible = filter === 'all' ? items : items.filter((item) => item.type === filter);
  const autoHandled = state.replies.filter((reply) => !reply.needsReview && reply.status === 'confirmed').slice(0, 3);

  return (
    <div className="mx-auto max-w-[1120px] space-y-6 px-4 py-6 sm:px-8 sm:py-8 fade-in">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-accent">MEERA’S WORKSPACE</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">My queue</h1>
          <p className="mt-1 text-sm text-ink-secondary">The work that needs your judgment. ProcWing keeps routine follow-ups moving.</p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-accent-border bg-accent-soft px-3.5 py-2.5 text-[12.5px] text-accent">
          <Sparkles className="h-4 w-4 shrink-0" />
          <span><strong>{items.length}</strong> items need attention</span>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="flex items-center gap-3 p-4"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent"><Landmark className="h-4 w-4" /></span><div><p className="text-xs text-ink-muted">Payments to reconcile</p><p className="text-lg font-semibold tabular-nums">{items.filter((item) => item.type === 'payments').length}</p></div></Card>
        <Card className="flex items-center gap-3 p-4"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-danger-bg text-danger-text"><AlertTriangle className="h-4 w-4" /></span><div><p className="text-xs text-ink-muted">Disputes for you</p><p className="text-lg font-semibold tabular-nums">{items.filter((item) => item.type === 'disputes').length}</p></div></Card>
        <Card className="flex items-center gap-3 p-4"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-warn-bg text-warn-text"><Clock3 className="h-4 w-4" /></span><div><p className="text-xs text-ink-muted">After the 3rd email</p><p className="text-lg font-semibold tabular-nums">{items.filter((item) => item.type === 'escalations').length}</p></div></Card>
        <Card className="flex items-center gap-3 p-4"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-warn-bg text-warn-text"><PencilLine className="h-4 w-4" /></span><div><p className="text-xs text-ink-muted">Customer changes</p><p className="text-lg font-semibold tabular-nums">{items.filter((item) => item.type === 'customers').length}</p></div></Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div><h2 className="text-[15px] font-semibold">Needs your attention</h2><p className="mt-0.5 text-xs text-ink-muted">Open an item to resolve it in context.</p></div>
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter queue">
            {FILTERS.map((option) => <button key={option.id} type="button" role="tab" aria-selected={filter === option.id} onClick={() => setFilter(option.id)} className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${filter === option.id ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink-secondary hover:bg-surface-subtle'}`}>{option.label}</button>)}
          </div>
        </div>
        {visible.length === 0 ? <div className="px-6 py-14 text-center"><CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" /><h3 className="mt-3 text-sm font-semibold">You’re all caught up</h3><p className="mt-1 text-xs text-ink-muted">ProcWing is handling the routine work in the background.</p></div> : <div className="divide-y divide-line">
          {visible.map((item) => { const Icon = item.icon; return <div key={`${item.type}-${item.id}`} className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-surface-subtle sm:flex-row sm:items-center sm:px-5">
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.tone === 'danger' ? 'bg-danger-bg text-danger-text' : item.tone === 'warn' ? 'bg-warn-bg text-warn-text' : 'bg-accent-soft text-accent'}`}><Icon className="h-4.5 w-4.5" /></span>
            <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-semibold text-ink">{item.title}</h3><Badge tone={item.tone}>{item.urgency}</Badge></div><p className="mt-1 text-[12.5px] text-ink-secondary">{item.detail}</p><p className="mt-1 text-[11.5px] text-ink-muted">{formatDate(item.date)}{item.amount ? ` · ${formatINR(item.amount)}` : ''}</p></div>
            <Button variant={item.tone === 'danger' ? 'danger' : 'primary'} size="sm" onClick={item.open}>{item.action}<ArrowUpRight className="h-3.5 w-3.5" /></Button>
          </div>; })}
        </div>}
      </Card>

      <Card className="overflow-hidden">
        <div className="flex items-center gap-2 border-b border-line px-4 py-3.5 sm:px-5"><CheckCircle2 className="h-4 w-4 text-emerald-600" /><div><h2 className="text-sm font-semibold">ProcWing handled</h2><p className="text-xs text-ink-muted">Routine updates that don’t need a decision</p></div></div>
        {autoHandled.length ? <div className="divide-y divide-line">{autoHandled.map((reply) => <div key={reply.id} className="flex items-start justify-between gap-3 px-4 py-3 sm:px-5"><div><p className="text-[12.5px] font-medium">{customerMap[reply.customerId]?.name} · {reply.invoiceIds.join(', ')}</p><p className="mt-0.5 text-xs text-ink-secondary">{reply.suggestedAction || reply.agentSummary}</p></div><Badge tone="ok">Handled</Badge></div>)}</div> : <p className="px-5 py-4 text-xs text-ink-muted">No recent automatic reply updates.</p>}
      </Card>
    </div>
  );
}
