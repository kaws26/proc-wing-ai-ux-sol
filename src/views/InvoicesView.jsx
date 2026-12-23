import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Mail,
  Pause,
  Play,
  Search,
  Send,
  Users,
  FileText,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { daysBetween, fillTemplate, formatDate, formatINR, classNames } from '../utils/format';
import { Badge, Button, Card, FollowupBadge, Modal, StatusBadge } from '../components/ui';

const GROUP_FILTERS = [
  { id: 'all', label: 'All invoices' },
  { id: 'not_started', label: 'Not started' },
  { id: 'overdue_30', label: 'Overdue > 30d' },
  { id: 'broken', label: 'Broken promises' },
  { id: 'disputed', label: 'Disputed' },
  { id: 'promised', label: 'Promised' },
  { id: 'active', label: 'Running' },
  { id: 'settled', label: 'Settled' },
];

export default function InvoicesView() {
  const {
    state,
    customerMap,
    metrics,
    invoiceFocusFilter,
    setInvoiceFocusFilter,
    selectedInvoiceId,
    setSelectedInvoiceId,
    startFollowups,
    pauseFollowups,
    navigate,
  } = useAppStore();

  const [mode, setMode] = useState('invoice'); // 'invoice' | 'customer'
  const [group, setGroup] = useState('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState([]);
  const [detailInvoiceId, setDetailInvoiceId] = useState(null);
  const [draftSubject, setDraftSubject] = useState('');
  const [draftBody, setDraftBody] = useState('');

  // Start follow-up modal
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardInvoiceIds, setWizardInvoiceIds] = useState([]);
  const [wizardPlaybookId, setWizardPlaybookId] = useState(state.playbooks[0]?.id || 'standard');
  const [wizardWhen, setWizardWhen] = useState('now');

  useEffect(() => {
    if (invoiceFocusFilter) {
      setGroup(invoiceFocusFilter);
      setInvoiceFocusFilter(null);
    }
  }, [invoiceFocusFilter, setInvoiceFocusFilter]);

  const filteredInvoices = useMemo(() => {
    return state.invoices
      .filter((inv) => {
        const days = daysBetween(inv.dueDate);
        if (group === 'not_started') return inv.status !== 'settled' && inv.followupStatus === 'not_started';
        if (group === 'overdue_30') return inv.status !== 'settled' && days > 30;
        if (group === 'broken') return inv.status === 'broken';
        if (group === 'disputed') return inv.status === 'disputed';
        if (group === 'promised') return inv.status === 'promised';
        if (group === 'active') return inv.followupStatus === 'active';
        if (group === 'settled') return inv.status === 'settled';
        return true;
      })
      .filter((inv) => {
        if (!query.trim()) return true;
        const q = query.toLowerCase();
        const cust = customerMap[inv.customerId];
        return (
          inv.id.toLowerCase().includes(q) ||
          cust?.name.toLowerCase().includes(q) ||
          cust?.contactName.toLowerCase().includes(q)
        );
      });
  }, [state.invoices, group, query, customerMap]);

  const customerGroups = useMemo(() => {
    return state.customers
      .map((cust) => {
        const invs = state.invoices.filter((i) => i.customerId === cust.id);
        const openInvs = invs.filter((i) => i.status !== 'settled');
        const openBalance = openInvs.reduce((s, i) => s + metrics.getBalance(i), 0);
        const maxOverdue = openInvs.reduce((m, i) => Math.max(m, daysBetween(i.dueDate)), 0);
        const disputedCount = openInvs.filter((i) => i.status === 'disputed').length;
        const activeCount = openInvs.filter((i) => i.followupStatus === 'active').length;
        return { cust, invs, openInvs, openBalance, maxOverdue, disputedCount, activeCount };
      })
      .filter((g) => {
        if (!query.trim()) return true;
        const q = query.toLowerCase();
        return g.cust.name.toLowerCase().includes(q) || g.cust.contactName.toLowerCase().includes(q);
      })
      .sort((a, b) => b.openBalance - a.openBalance);
  }, [state.customers, state.invoices, metrics, query]);

  const toggleSelect = (id) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAllVisible = () => {
    const visibleOpen = filteredInvoices.filter((i) => i.status !== 'settled').map((i) => i.id);
    const allSelected = visibleOpen.length > 0 && visibleOpen.every((id) => selected.includes(id));
    setSelected(allSelected ? [] : visibleOpen);
  };

  const openWizard = (invoiceIds) => {
    const ids = invoiceIds.filter(Boolean);
    if (ids.length === 0) return;
    setWizardInvoiceIds(ids);
    const firstInv = state.invoices.find((i) => i.id === ids[0]);
    setWizardPlaybookId(firstInv?.playbookId || 'standard');
    setWizardWhen('now');
    setWizardOpen(true);
  };

  useEffect(() => {
    if (!selectedInvoiceId) return;
    const invoice = state.invoices.find((item) => item.id === selectedInvoiceId);
    if (invoice) openInvoiceDetail(invoice);
    setSelectedInvoiceId(null);
  }, [selectedInvoiceId, state.invoices, setSelectedInvoiceId]);

  const wizardInvoices = wizardInvoiceIds
    .map((id) => state.invoices.find((i) => i.id === id))
    .filter(Boolean);
  const detailInvoice = state.invoices.find((i) => i.id === detailInvoiceId);
  const detailCustomer = detailInvoice ? customerMap[detailInvoice.customerId] : null;
  const relatedPayments = detailInvoice ? state.payments.filter((p) => (p.allocations || []).some((a) => a.invoiceId === detailInvoice.id) || p.status !== 'matched' && p.suggestedCustomerId === detailInvoice.customerId) : [];
  const relatedReplies = detailInvoice ? state.replies.filter((r) => r.invoiceIds.includes(detailInvoice.id)) : [];
  const openInvoiceDetail = (inv) => {
    const cust = customerMap[inv.customerId];
    const playbook = state.playbooks.find((p) => p.id === inv.playbookId) || state.playbooks[0];
    const step = playbook?.steps?.[0];
    setDetailInvoiceId(inv.id);
    setDraftSubject(step ? fillTemplate(step.subject, inv, cust?.contactName) : `Payment status: ${inv.id}`);
    setDraftBody(step ? fillTemplate(step.body, inv, cust?.contactName) : `Dear ${cust?.contactName || 'Accounts team'},\n\nPlease share an update on invoice ${inv.id}.\n\nRegards,\nMeera`);
  };
  const wizardPlaybook = state.playbooks.find((p) => p.id === wizardPlaybookId) || state.playbooks[0];
  const sampleInv = wizardInvoices[0];
  const sampleCust = sampleInv ? customerMap[sampleInv.customerId] : null;
  const wizardWarnings = Array.from(
    new Set(
      wizardInvoices
        .map((i) => customerMap[i.customerId]?.contactWarning)
        .filter(Boolean)
    )
  );
  const wizardDisputed = wizardInvoices.filter((i) => i.status === 'disputed').length;

  const confirmWizard = () => {
    startFollowups({
      invoiceIds: wizardInvoiceIds,
      playbookId: wizardPlaybookId,
      startWhen: wizardWhen,
    });
    setWizardOpen(false);
    setSelected([]);
  };

  return (
    <div className="mx-auto max-w-[1160px] px-4 py-6 sm:px-8 sm:py-8 space-y-5 fade-in pb-24">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-ink">Customers & invoices</h1>
          <p className="mt-0.5 text-[13px] text-ink-muted">
            Review open balances and start a sequence for one invoice, a customer, or selected invoices.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* Segmented Mode Toggle */}
          <div className="inline-flex rounded-lg border border-line bg-surface p-0.5">
            <button
              type="button"
              onClick={() => { setMode('invoice'); setSelected([]); }}
              className={classNames(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors',
                mode === 'invoice' ? 'bg-surface-muted text-ink' : 'text-ink-muted hover:text-ink'
              )}
            >
              <FileText className="h-3.5 w-3.5" />
              By invoice
            </button>
            <button
              type="button"
              onClick={() => { setMode('customer'); setSelected([]); }}
              className={classNames(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors',
                mode === 'customer' ? 'bg-surface-muted text-ink' : 'text-ink-muted hover:text-ink'
              )}
            >
              <Users className="h-3.5 w-3.5" />
              By customer
            </button>
          </div>
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find customer or invoice…"
              className="w-full rounded-lg border border-line bg-surface py-1.5 pl-8 pr-3 text-[13px] text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Smart Group Pills (invoice mode) */}
      {mode === 'invoice' && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {GROUP_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => { setGroup(f.id); setSelected([]); }}
                className={classNames(
                  'rounded-full px-3 py-1 text-[12px] font-medium border transition-colors',
                  group === f.id
                    ? 'bg-ink text-white border-ink'
                    : 'bg-surface text-ink-secondary border-line hover:bg-surface-subtle'
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
          {group !== 'all' && filteredInvoices.some((i) => i.status !== 'settled') && (
            <Button
              size="sm"
              variant="primary"
              onClick={() => openWizard(filteredInvoices.filter((i) => i.status !== 'settled').map((i) => i.id))}
            >
              <Play className="h-3.5 w-3.5" />
              Follow up entire group ({filteredInvoices.filter((i) => i.status !== 'settled').length})
            </Button>
          )}
        </div>
      )}

      {/* Table Views */}
      {mode === 'invoice' ? (
        <Card className="overflow-hidden">
          <div
            tabIndex={0}
            role="region"
            aria-label="Receivables invoices table"
            className="overflow-x-auto max-h-[66vh]"
          >
            <table className="w-full border-separate border-spacing-0 text-left text-[13px]">
              <thead className="sticky top-0 z-10 bg-surface-subtle text-[11.5px] font-semibold uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="border-b border-line px-4 py-3 w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all open invoices"
                      checked={
                        filteredInvoices.some((i) => i.status !== 'settled') &&
                        filteredInvoices
                          .filter((i) => i.status !== 'settled')
                          .every((i) => selected.includes(i.id))
                      }
                      onChange={toggleSelectAllVisible}
                      className="h-4 w-4 rounded accent-accent"
                    />
                  </th>
                  <th className="border-b border-line px-3 py-3">Invoice</th>
                  <th className="border-b border-line px-3 py-3">Customer</th>
                  <th className="border-b border-line px-3 py-3">Due</th>
                  <th className="border-b border-line px-3 py-3 text-right">Open balance</th>
                  <th className="border-b border-line px-3 py-3">Status</th>
                  <th className="border-b border-line px-3 py-3">Follow-up</th>
                  <th className="border-b border-line px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredInvoices.map((inv) => {
                  const cust = customerMap[inv.customerId];
                  const bal = metrics.getBalance(inv);
                  const overdueDays = daysBetween(inv.dueDate);
                  const isSel = selected.includes(inv.id);

                  return (
                    <tr
                      key={inv.id}
                      className={classNames(
                        'hover:bg-surface-subtle transition-colors',
                        isSel && 'bg-accent-soft/40'
                      )}
                    >
                      <td className="border-b border-line px-4 py-3">
                        <input
                          type="checkbox"
                          disabled={inv.status === 'settled'}
                          aria-label={`Select ${inv.id}`}
                          checked={isSel}
                          onChange={() => toggleSelect(inv.id)}
                          className="h-4 w-4 rounded accent-accent disabled:opacity-40"
                        />
                      </td>
                      <th scope="row" className="border-b border-line px-3 py-3 font-medium whitespace-nowrap">
                        <button type="button" onClick={() => openInvoiceDetail(inv)} className="font-semibold text-accent underline-offset-2 hover:underline">{inv.id}</button>
                      </th>
                      <td className="border-b border-line px-3 py-3">
                        <div className="font-medium text-ink whitespace-nowrap">{cust?.name}</div>
                        <div className="text-[11.5px] text-ink-muted flex items-center gap-1.5">
                          <span>{cust?.contactName}</span>
                          {cust?.contactWarning && (
                            <span title={cust.contactWarning} className="inline-flex">
                              <AlertTriangle className="h-3 w-3 text-amber-600" />
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="border-b border-line px-3 py-3 whitespace-nowrap tabular-nums">
                        <div className="text-ink">{formatDate(inv.dueDate)}</div>
                        {inv.status !== 'settled' && overdueDays > 0 && (
                          <div className="text-[11.5px] text-danger-text">{overdueDays}d overdue</div>
                        )}
                      </td>
                      <td className="border-b border-line px-3 py-3 text-right whitespace-nowrap tabular-nums">
                        <div className="font-medium text-ink">{formatINR(bal)}</div>
                        {bal !== inv.amount && (
                          <div className="text-[11.5px] text-ink-muted">of {formatINR(inv.amount)}</div>
                        )}
                      </td>
                      <td className="border-b border-line px-3 py-3 whitespace-nowrap">
                        <StatusBadge status={inv.status} />
                        {inv.promiseDate && inv.status === 'promised' && (
                          <div className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                            {formatDate(inv.promiseDate)}
                          </div>
                        )}
                      </td>
                      <td className="border-b border-line px-3 py-3 whitespace-nowrap">
                        <FollowupBadge status={inv.followupStatus} />
                        <div className="mt-0.5 text-[11px] text-ink-muted truncate max-w-[160px]">
                          {inv.lastAction}
                        </div>
                      </td>
                      <td className="border-b border-line px-4 py-3 text-right whitespace-nowrap">
                        {inv.status === 'settled' ? (
                          <span className="text-[12px] text-ink-subtle">Paid</span>
                        ) : inv.followupStatus === 'active' ? (
                          <Button size="sm" variant="ghost" onClick={() => pauseFollowups([inv.id])}>
                            <Pause className="h-3.5 w-3.5" />
                            Pause
                          </Button>
                        ) : (
                          <Button size="sm" variant="secondary" onClick={() => openWizard([inv.id])}>
                            <Play className="h-3.5 w-3.5 text-accent" />
                            Start
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {customerGroups.map(({ cust, invs, openInvs, openBalance, maxOverdue, disputedCount, activeCount }) => (
            <Card key={cust.id} className="p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-[15px] font-semibold text-ink truncate">{cust.name}</h3>
                    <p className="text-[12.5px] text-ink-muted truncate">
                      {cust.contactName} · {cust.email}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[15px] font-semibold text-ink tabular-nums">{formatINR(openBalance)}</p>
                    <p className="text-[11.5px] text-ink-muted">{openInvs.length} open of {invs.length}</p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {openBalance === 0 && <Badge tone="ok">All settled</Badge>}
                  {maxOverdue > 0 && openBalance > 0 && <Badge tone="neutral">{maxOverdue}d oldest overdue</Badge>}
                  {disputedCount > 0 && <Badge tone="danger">{disputedCount} disputed</Badge>}
                  {activeCount > 0 && <Badge tone="accent">{activeCount} running</Badge>}
                  {cust.advanceBalance > 0 && (
                    <Badge tone="info">Advance: {formatINR(cust.advanceBalance)}</Badge>
                  )}
                  {cust.contactWarning && (
                    <Badge tone="warn">
                      <AlertTriangle className="h-3 w-3" /> {cust.contactWarning}
                    </Badge>
                  )}
                </div>
                {cust.notes && (
                  <p className="mt-2.5 text-[12px] text-ink-secondary">{cust.notes}</p>
                )}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-line">
                <span className="text-[12px] text-ink-muted tabular-nums">
                  {openInvs.map((i) => i.id).join(', ') || 'No open invoices'}
                </span>
                {openInvs.length > 0 && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => openWizard(openInvs.map((i) => i.id))}
                  >
                    <Play className="h-3.5 w-3.5 text-accent" />
                    Follow up ({openInvs.length})
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Floating Bulk Action Bar */}
      {selected.length > 0 && (
        <div className="fixed bottom-5 left-1/2 z-30 -translate-x-1/2 flex items-center gap-3 rounded-2xl border border-line-strong bg-ink px-4 py-2.5 text-white shadow-xl slide-up">
          <span className="text-[13px] font-medium tabular-nums">
            {selected.length} invoice{selected.length === 1 ? '' : 's'} selected
          </span>
          <div className="h-4 w-px bg-white/20" />
          <button
            type="button"
            onClick={() => openWizard(selected)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-[12.5px] font-medium text-white hover:bg-accent-hover transition-colors"
          >
            <Play className="h-3.5 w-3.5" />
            Start follow-up
          </button>
          <button
            type="button"
            onClick={() => { pauseFollowups(selected); setSelected([]); }}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-white/85 hover:bg-white/10 transition-colors"
          >
            <Pause className="h-3.5 w-3.5" />
            Pause
          </button>
          <button
            type="button"
            onClick={() => setSelected([])}
            className="text-[12px] text-white/60 hover:text-white px-1"
          >
            Clear
          </button>
        </div>
      )}

      {/* Start Follow-up Wizard Modal */}
      <Modal
        open={Boolean(detailInvoice)}
        onClose={() => setDetailInvoiceId(null)}
        title={detailInvoice ? `${detailInvoice.id} · ${detailCustomer?.name}` : 'Invoice details'}
        subtitle="Invoice position, payment activity, customer replies and follow-up in one place."
        className="!max-w-[860px]"
      >
        {detailInvoice && <div className="grid gap-5 p-5 lg:grid-cols-[1fr_1.15fr]">
          <div className="space-y-4">
            <Card className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-3"><div><p className="text-xs text-ink-muted">Open balance</p><p className="text-2xl font-semibold tabular-nums">{formatINR(metrics.getBalance(detailInvoice))}</p></div><StatusBadge status={detailInvoice.status} /></div>
              <div className="grid grid-cols-2 gap-3 border-t border-line pt-3 text-[12.5px]"><div><p className="text-ink-muted">Invoice total</p><p className="font-medium">{formatINR(detailInvoice.amount)}</p></div><div><p className="text-ink-muted">Due date</p><p className="font-medium">{formatDate(detailInvoice.dueDate)}</p></div><div><p className="text-ink-muted">Paid</p><p className="font-medium">{formatINR(detailInvoice.paidAmount || 0)}</p></div><div><p className="text-ink-muted">TDS / credit note</p><p className="font-medium">{formatINR((detailInvoice.tdsAmount || 0) + (detailInvoice.cnAmount || 0))}</p></div></div>
              <div className="border-t border-line pt-3"><FollowupBadge status={detailInvoice.followupStatus} /><p className="mt-1 text-xs text-ink-muted">{detailInvoice.lastAction}</p></div>
            </Card>
            <Card className="p-4"><h3 className="text-sm font-semibold">Transactions</h3><div className="mt-2 divide-y divide-line">{relatedPayments.length ? relatedPayments.map((p) => <button key={p.id} type="button" onClick={() => { setDetailInvoiceId(null); navigate('payments', { paymentId: p.id }); }} className="flex w-full items-start justify-between gap-2 py-2 text-left hover:text-accent"><span><span className="block text-[12.5px] font-medium">{p.id} · {p.narration}</span><span className="text-[11.5px] text-ink-muted">{formatDate(p.date)} · {p.status === 'matched' ? 'Matched' : 'Needs allocation'}</span></span><span className="text-[12.5px] font-semibold">{formatINR(p.amount)}</span></button>) : <p className="py-3 text-[12.5px] text-ink-muted">No linked bank transactions yet.</p>}</div></Card>
            <Card className="p-4"><h3 className="text-sm font-semibold">Customer replies</h3><div className="mt-2 space-y-2">{relatedReplies.length ? relatedReplies.map((r) => <div key={r.id} className="rounded-lg bg-surface-subtle p-3"><div className="flex justify-between gap-2"><Badge tone={r.category === 'dispute' ? 'danger' : r.category === 'promise' ? 'info' : 'warn'}>{r.category}</Badge><span className="text-[11px] text-ink-muted">{formatDate(r.receivedAt)}</span></div><p className="mt-1 text-[12.5px] text-ink-secondary">“{r.text}”</p></div>) : <p className="py-2 text-[12.5px] text-ink-muted">No replies linked to this invoice.</p>}</div></Card>
          </div>
          <div className="space-y-4"><Card className="p-4 space-y-3"><div><h3 className="text-sm font-semibold">Write a follow-up email</h3><p className="text-[12px] text-ink-muted">Drafted for {detailCustomer?.contactName} · {detailCustomer?.email}</p></div><div><label className="mb-1 block text-xs font-medium text-ink-secondary">Subject</label><input value={draftSubject} onChange={(e) => setDraftSubject(e.target.value)} className="w-full rounded-lg border border-line px-3 py-2 text-[13px]" /></div><div><label className="mb-1 block text-xs font-medium text-ink-secondary">Message</label><textarea rows={10} value={draftBody} onChange={(e) => setDraftBody(e.target.value)} className="w-full resize-y rounded-lg border border-line px-3 py-2 text-[13px] leading-relaxed" /></div><div className="flex flex-wrap justify-end gap-2 border-t border-line pt-3"><Button variant="secondary" onClick={() => { setDetailInvoiceId(null); navigate('replies'); }}>Open replies</Button><Button variant="primary" onClick={() => { setDetailInvoiceId(null); openWizard([detailInvoice.id]); }}><Play className="h-3.5 w-3.5" />Choose sequence</Button></div><p className="text-[11.5px] text-ink-muted">Email delivery is represented as a draft in this clickable mockup.</p></Card></div>
        </div>}
      </Modal>

      {/* Start Follow-up Wizard Modal */}
      <Modal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        title={`Start follow-up for ${wizardInvoiceIds.length} invoice${wizardInvoiceIds.length === 1 ? '' : 's'}`}
        subtitle="Pick a sequence and timing. ProcWing automatically pauses when a customer replies."
      >
        <div className="p-6 space-y-5">
          {/* Warnings */}
          {(wizardWarnings.length > 0 || wizardDisputed > 0) && (
            <div className="rounded-xl border border-warn-border bg-warn-bg p-3.5 space-y-1 text-[12.5px] text-warn-text">
              <p className="font-semibold flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4" />
                Heads up before you send
              </p>
              {wizardWarnings.map((w) => (
                <p key={w}>• {w}</p>
              ))}
              {wizardDisputed > 0 && (
                <p>• {wizardDisputed} selected invoice{wizardDisputed === 1 ? ' has' : 's have'} an open dispute. Consider resolving it first.</p>
              )}
            </div>
          )}

          {/* Scope chips */}
          <div>
            <p className="text-[12px] font-medium text-ink-secondary mb-2">Included invoices</p>
            <div className="flex flex-wrap gap-1.5">
              {wizardInvoices.map((inv) => (
                <Badge key={inv.id} tone="neutral">
                  {inv.id} · {customerMap[inv.customerId]?.name} · {formatINR(metrics.getBalance(inv))}
                </Badge>
              ))}
            </div>
          </div>

          {/* Playbook + Timing */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">
                Follow-up playbook
              </label>
              <select
                value={wizardPlaybookId}
                onChange={(e) => setWizardPlaybookId(e.target.value)}
                className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink focus:border-accent focus:outline-none"
              >
                {state.playbooks.map((pb) => (
                  <option key={pb.id} value={pb.id}>
                    {pb.name} ({pb.steps.length} steps)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">
                When to send Step 1
              </label>
              <select
                value={wizardWhen}
                onChange={(e) => setWizardWhen(e.target.value)}
                className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink focus:border-accent focus:outline-none"
              >
                <option value="now">Immediately (today)</option>
                <option value="tomorrow">Tomorrow morning (9:30 AM IST)</option>
                <option value="after_promise">Wait until promised date passes</option>
              </select>
            </div>
          </div>

          {/* Live Email Preview */}
          {sampleInv && wizardPlaybook?.steps[0] && (
            <div className="rounded-xl border border-line bg-surface-subtle overflow-hidden">
              <div className="flex items-center gap-2 border-b border-line px-4 py-2.5 text-[12px] text-ink-muted">
                <Mail className="h-3.5 w-3.5" />
                Preview of Step 1 ({wizardPlaybook.steps[0].name}) — {sampleCust?.name}
              </div>
              <div className="p-4 space-y-2 text-[13px]">
                <p className="text-ink-muted">
                  To: <span className="text-ink">{sampleCust?.email}</span>
                </p>
                <p className="font-semibold text-ink">
                  {fillTemplate(wizardPlaybook.steps[0].subject, sampleInv, sampleCust?.contactName)}
                </p>
                <p className="whitespace-pre-line text-ink-secondary leading-relaxed">
                  {fillTemplate(wizardPlaybook.steps[0].body, sampleInv, sampleCust?.contactName)}
                </p>
              </div>
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
            <Button variant="secondary" onClick={() => setWizardOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={confirmWizard}>
              <Send className="h-3.5 w-3.5" />
              Start follow-up ({wizardInvoiceIds.length})
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}


