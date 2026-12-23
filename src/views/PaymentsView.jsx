import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  Landmark,
  Search,
  Sparkles,
  Plus,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { formatDate, formatINR, formatINRCompact, classNames } from '../utils/format';
import { Badge, Button, Card } from '../components/ui';

const TABS = [
  { id: 'action', label: 'Needs action' },
  { id: 'split', label: 'Ready to split' },
  { id: 'match', label: 'Needs payer' },
  { id: 'matched', label: 'Reconciled' },
  { id: 'non_ar', label: 'Non-AR' },
];

export default function PaymentsView() {
  const {
    state,
    customerMap,
    metrics,
    selectedPaymentId,
    setSelectedPaymentId,
    allocatePayment,
    ignorePayment,
  } = useAppStore();

  const [tab, setTab] = useState('action');
  const [query, setQuery] = useState('');

  // Allocator working state
  const [customerId, setCustomerId] = useState('');
  const [rows, setRows] = useState([]); // [{ invoiceId, payAmount, tdsAmount, cnAmount }]
  const [keepAdvance, setKeepAdvance] = useState(false);
  const [saveAlias, setSaveAlias] = useState(false);
  const [aliasText, setAliasText] = useState('');
  const [saveTdsRule, setSaveTdsRule] = useState(false);
  const [ignoreRemember, setIgnoreRemember] = useState(true);
  const [overrideNonAr, setOverrideNonAr] = useState(false);

  const counts = useMemo(() => ({
    action: state.payments.filter((p) => p.status === 'needs_split' || p.status === 'needs_match' || p.status === 'non_ar').length,
    split: state.payments.filter((p) => p.status === 'needs_split').length,
    match: state.payments.filter((p) => p.status === 'needs_match').length,
    matched: state.payments.filter((p) => p.status === 'matched').length,
    non_ar: state.payments.filter((p) => p.status === 'non_ar' || p.status === 'ignored').length,
  }), [state.payments]);

  const filtered = useMemo(() => {
    return state.payments
      .filter((p) => {
        if (tab === 'action') return p.status === 'needs_split' || p.status === 'needs_match' || p.status === 'non_ar';
        if (tab === 'split') return p.status === 'needs_split';
        if (tab === 'match') return p.status === 'needs_match';
        if (tab === 'matched') return p.status === 'matched';
        if (tab === 'non_ar') return p.status === 'non_ar' || p.status === 'ignored';
        return true;
      })
      .filter((p) => {
        if (!query.trim()) return true;
        const q = query.toLowerCase();
        const cust = customerMap[p.suggestedCustomerId];
        return (
          p.narration.toLowerCase().includes(q) ||
          p.reference.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q) ||
          cust?.name.toLowerCase().includes(q) ||
          String(p.amount).includes(q)
        );
      });
  }, [state.payments, tab, query, customerMap]);

  useEffect(() => {
    if (!selectedPaymentId) return;
    const found = state.payments.find((p) => p.id === selectedPaymentId);
    if (!found) return;
    if (found.status === 'matched') setTab('matched');
    else if (found.status === 'ignored') setTab('non_ar');
  }, [selectedPaymentId, state.payments]);

  const activeTxn = useMemo(() => {
    if (selectedPaymentId) {
      const f = filtered.find((p) => p.id === selectedPaymentId);
      if (f) return f;
    }
    return filtered[0] || null;
  }, [filtered, selectedPaymentId]);

  // Hydrate allocator state when active payment changes
  useEffect(() => {
    if (!activeTxn) return;
    setCustomerId(activeTxn.suggestedCustomerId || '');
    const seedRows =
      activeTxn.status === 'matched' && activeTxn.allocations?.length
        ? activeTxn.allocations
        : activeTxn.suggestedAllocations || [];
    setRows(seedRows.map((r) => ({ ...r })));
    setKeepAdvance(Boolean(activeTxn.unappliedAdvance > 0 || activeTxn.presetMode === 'advance'));
    setAliasText(activeTxn.aliasCandidate || (activeTxn.presetMode === 'unknown' ? activeTxn.narration : ''));
    setSaveAlias(Boolean(activeTxn.aliasCandidate));
    setSaveTdsRule(Boolean(activeTxn.presetMode === 'tds'));
    setIgnoreRemember(true);
    setOverrideNonAr(false);
  }, [activeTxn?.id]);

  const customerInvoices = useMemo(() => {
    if (!customerId) return [];
    return state.invoices.filter((i) => i.customerId === customerId && (i.status !== 'settled' || rows.some((r) => r.invoiceId === i.id)));
  }, [state.invoices, customerId, rows]);

  const handleCustomerChange = (nextId) => {
    setCustomerId(nextId);
    const open = state.invoices.filter((i) => i.customerId === nextId && i.status !== 'settled');
    if (activeTxn && open.length > 0) {
      let remaining = activeTxn.amount;
      const auto = [];
      for (const inv of open) {
        if (remaining <= 0) break;
        const bal = metrics.getBalance(inv);
        const take = Math.min(bal, remaining);
        auto.push({ invoiceId: inv.id, payAmount: take, tdsAmount: 0, cnAmount: 0 });
        remaining -= take;
      }
      setRows(auto);
    } else {
      setRows([]);
    }
    if (activeTxn && nextId && !aliasText) {
      const cleaned = activeTxn.narration.replace(/^(NEFT|RTGS|IMPS|UPI)\s*(CR-)?/i, '').slice(0, 32).trim();
      setAliasText(cleaned);
    }
  };

  const updateRow = (invoiceId, field, value) => {
    const clean = Math.max(0, Math.round(Number(value) || 0));
    setRows((prev) => {
      const exists = prev.find((r) => r.invoiceId === invoiceId);
      if (exists) {
        return prev.map((r) => (r.invoiceId === invoiceId ? { ...r, [field]: clean } : r));
      }
      return [...prev, { invoiceId, payAmount: 0, tdsAmount: 0, cnAmount: 0, [field]: clean }];
    });
  };

  const toggleInvoiceRow = (inv) => {
    setRows((prev) => {
      const exists = prev.some((r) => r.invoiceId === inv.id);
      if (exists) return prev.filter((r) => r.invoiceId !== inv.id);
      const allocatedSoFar = prev.reduce((s, r) => s + (Number(r.payAmount) || 0), 0);
      const rem = Math.max(0, (activeTxn?.amount || 0) - allocatedSoFar);
      const bal = metrics.getBalance(inv);
      return [...prev, { invoiceId: inv.id, payAmount: Math.min(rem, bal), tdsAmount: 0, cnAmount: 0 }];
    });
  };

  const applyTdsChip = (inv, pct) => {
    const tds = Math.round((inv.amount * pct) / 100);
    const net = Math.max(0, inv.amount - tds);
    setRows((prev) => {
      const exists = prev.some((r) => r.invoiceId === inv.id);
      if (exists) {
        return prev.map((r) => (r.invoiceId === inv.id ? { ...r, payAmount: net, tdsAmount: tds } : r));
      }
      return [...prev, { invoiceId: inv.id, payAmount: net, tdsAmount: tds, cnAmount: 0 }];
    });
    setSaveTdsRule(true);
  };

  const applyCreditNoteChip = (inv, cnValue) => {
    const net = Math.max(0, inv.amount - cnValue);
    setRows((prev) => {
      const exists = prev.some((r) => r.invoiceId === inv.id);
      if (exists) {
        return prev.map((r) => (r.invoiceId === inv.id ? { ...r, payAmount: net, cnAmount: cnValue } : r));
      }
      return [...prev, { invoiceId: inv.id, payAmount: net, tdsAmount: 0, cnAmount: cnValue }];
    });
  };

  const allocatedCash = rows.reduce((s, r) => s + (Number(r.payAmount) || 0), 0);
  const totalTds = rows.reduce((s, r) => s + (Number(r.tdsAmount) || 0), 0);
  const totalCn = rows.reduce((s, r) => s + (Number(r.cnAmount) || 0), 0);
  const remainingCash = (activeTxn?.amount || 0) - allocatedCash;
  const overAllocated = remainingCash < 0;
  const canConfirm =
    Boolean(activeTxn) &&
    Boolean(customerId) &&
    !overAllocated &&
    (remainingCash === 0 || keepAdvance) &&
    activeTxn.status !== 'matched';

  const handleConfirmAllocation = () => {
    if (!canConfirm) return;
    allocatePayment({
      paymentId: activeTxn.id,
      customerId,
      allocations: rows.filter((r) => r.payAmount > 0 || r.tdsAmount > 0 || r.cnAmount > 0),
      unappliedAdvance: remainingCash > 0 && keepAdvance ? remainingCash : 0,
      saveAlias,
      aliasText: aliasText.trim(),
      saveTdsRule: saveTdsRule && totalTds > 0,
    });
  };

  const activeCust = customerId ? customerMap[customerId] : null;
  const pctAllocated = activeTxn ? Math.min(100, (allocatedCash / Math.max(activeTxn.amount, 1)) * 100) : 0;

  return (
    <div className="flex h-[calc(100vh-3.5rem)] lg:h-screen flex-col fade-in">
      {/* Header */}
      <div className="border-b border-line bg-surface px-4 pt-5 sm:px-8 shrink-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-[20px] font-semibold tracking-tight text-ink">Bank payments</h1>
            <p className="mt-0.5 text-[13px] text-ink-muted">
              Match incoming credits and split lump sums, part payments, TDS, credit notes, or advances.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden xl:flex items-center gap-2 text-[12px] text-ink-muted bg-surface-subtle border border-line rounded-lg px-3 py-1.5 tabular-nums">
              <Landmark className="h-3.5 w-3.5 text-accent" />
              <span>Unsplit in bank:</span>
              <strong className="font-semibold text-ink">{formatINRCompact(metrics.unallocatedCash)}</strong>
            </div>
            <div className="relative w-full sm:w-60">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search narration, UTR, ₹…"
                className="w-full rounded-lg border border-line bg-surface-subtle py-1.5 pl-8 pr-3 text-[13px] text-ink placeholder:text-ink-subtle focus:border-accent focus:bg-surface focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="mt-4 flex gap-5 overflow-x-auto" role="tablist" aria-label="Payment filters">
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
              <span className="ml-1 text-[11.5px] tabular-nums text-ink-subtle">{counts[t.id]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Master-Detail Split */}
      <div className="flex flex-1 min-h-0 flex-col md:flex-row">
        {/* Left List */}
        <div className="w-full md:w-[340px] lg:w-[380px] shrink-0 overflow-y-auto border-b md:border-b-0 md:border-r border-line bg-surface divide-y divide-line max-h-[40vh] md:max-h-none">
          {filtered.length === 0 ? (
            <div className="p-8 text-center">
              <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-600" />
              <p className="mt-2 text-[13.5px] font-medium text-ink">Nothing left in this tab</p>
              <p className="mt-1 text-[12.5px] text-ink-muted">Every bank credit here is reconciled.</p>
            </div>
          ) : (
            filtered.map((p) => {
              const cust = customerMap[p.suggestedCustomerId];
              const isSelected = activeTxn?.id === p.id;
              const statusBadge =
                p.status === 'matched'
                  ? { tone: 'ok', label: 'Matched' }
                  : p.status === 'ignored'
                  ? { tone: 'neutral', label: 'Ignored' }
                  : p.status === 'non_ar'
                  ? { tone: 'neutral', label: 'Non-AR' }
                  : p.presetMode === 'tds'
                  ? { tone: 'info', label: 'TDS 2%' }
                  : p.presetMode === 'credit_note'
                  ? { tone: 'warn', label: 'Net of CN' }
                  : p.status === 'needs_split'
                  ? { tone: 'accent', label: 'Split ready' }
                  : p.confidence === 'low'
                  ? { tone: 'warn', label: 'Unknown' }
                  : { tone: 'info', label: 'Alias check' };

              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPaymentId(p.id)}
                  className={classNames(
                    'w-full px-4 py-3.5 text-left transition-colors block',
                    isSelected ? 'bg-accent-soft/60' : 'hover:bg-surface-subtle'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-semibold text-ink tabular-nums">
                      {formatINR(p.amount)}
                    </span>
                    <span className="text-[11.5px] text-ink-muted tabular-nums">{formatDate(p.date)}</span>
                  </div>
                  <p className="mt-1 text-[12px] font-mono text-ink-secondary truncate">{p.narration}</p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <Badge tone={statusBadge.tone}>{statusBadge.label}</Badge>
                    <span className="text-[11.5px] text-ink-muted truncate">
                      {cust ? cust.name : p.status === 'non_ar' ? 'Bank interest' : 'Unassigned'}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Right Detail / Split Allocator */}
        <div className="flex-1 overflow-y-auto bg-canvas p-4 sm:p-7">
          {!activeTxn ? (
            <div className="flex h-full items-center justify-center text-[13.5px] text-ink-muted">
              Select a bank credit to match and allocate it across invoices.
            </div>
          ) : (
            <div className="mx-auto max-w-[740px] space-y-5">
              {/* Transaction Card */}
              <Card className="p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[12px] font-medium text-ink-muted">
                        {activeTxn.id} · {formatDate(activeTxn.date)}
                      </span>
                      {activeTxn.reference && (
                        <span className="rounded bg-surface-muted px-2 py-0.5 text-[11px] font-mono text-ink-secondary">
                          Ref: {activeTxn.reference}
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-[14px] font-mono font-medium text-ink break-all">
                      {activeTxn.narration}
                    </p>
                  </div>
                  <div className="text-left sm:text-right shrink-0">
                    <p className="text-[11.5px] text-ink-muted">Received in bank</p>
                    <p className="text-[22px] font-semibold tracking-tight text-ink tabular-nums">
                      {formatINR(activeTxn.amount)}
                    </p>
                  </div>
                </div>

                {/* Why ProcWing suggests this */}
                <div className="mt-4 flex items-start gap-2 rounded-lg bg-surface-subtle border border-line px-3.5 py-2.5 text-[12.5px] text-ink-secondary">
                  <Sparkles className="h-4 w-4 text-accent shrink-0 mt-0.5" />
                  <span>
                    <strong className="font-medium text-ink">Why ProcWing flagged this: </strong>
                    {activeTxn.matchReason}
                  </span>
                </div>
              </Card>

              {/* Non-AR / Ignore Flow */}
              {activeTxn.status === 'non_ar' && !overrideNonAr ? (
                <Card className="p-5 space-y-4">
                  <div>
                    <h2 className="text-[15px] font-semibold text-ink">Not a customer payment</h2>
                    <p className="mt-1 text-[13px] text-ink-secondary">
                      Ignoring this removes it from your reconciliation queue without touching any customer ledger.
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-[13px] text-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ignoreRemember}
                      onChange={(e) => setIgnoreRemember(e.target.checked)}
                      className="h-4 w-4 rounded accent-accent"
                    />
                    Remember &ldquo;{activeTxn.narration}&rdquo; as non-AR in Agent Memory
                  </label>
                  <div className="flex items-center gap-2">
                    <Button variant="primary" onClick={() => ignorePayment(activeTxn.id, ignoreRemember)}>
                      <Ban className="h-4 w-4" />
                      Ignore as non-AR
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setOverrideNonAr(true);
                        setCustomerId(state.customers[0]?.id || '');
                      }}
                    >
                      Actually, assign to a customer
                    </Button>
                  </div>
                </Card>
              ) : activeTxn.status === 'ignored' ? (
                <Card className="p-5 flex items-center gap-3 text-[13.5px] text-ink-secondary">
                  <Ban className="h-5 w-5 text-ink-muted" />
                  <span>Ignored as non-AR credit. Nothing posted to customer ledgers.</span>
                </Card>
              ) : (
                <>
                  {/* Step 1: Identify Customer */}
                  <Card className="p-5 space-y-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                      <div className="flex-1">
                        <label className="block text-[12px] font-semibold text-ink-secondary uppercase tracking-wide mb-1.5">
                          1. Whose payment is this?
                        </label>
                        <select
                          value={customerId}
                          disabled={activeTxn.status === 'matched'}
                          onChange={(e) => handleCustomerChange(e.target.value)}
                          className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13.5px] font-medium text-ink focus:border-accent focus:outline-none disabled:bg-surface-subtle"
                        >
                          <option value="">Select customer…</option>
                          {state.customers.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} ({c.contactName})
                            </option>
                          ))}
                        </select>
                      </div>
                      {activeCust && activeCust.creditNoteBalance > 0 && (
                        <Badge tone="warn">
                          Open CN available: {formatINR(activeCust.creditNoteBalance)}
                        </Badge>
                      )}
                    </div>

                    {activeTxn.status !== 'matched' && customerId && (
                      <div className="rounded-lg border border-line bg-surface-subtle p-3 space-y-2">
                        <label className="flex items-center gap-2 text-[12.5px] font-medium text-ink cursor-pointer">
                          <input
                            type="checkbox"
                            checked={saveAlias}
                            onChange={(e) => setSaveAlias(e.target.checked)}
                            className="h-4 w-4 rounded accent-accent"
                          />
                          Remember sender name as an alias for {activeCust?.name}
                        </label>
                        {saveAlias && (
                          <input
                            type="text"
                            value={aliasText}
                            onChange={(e) => setAliasText(e.target.value)}
                            placeholder="Bank narration alias (e.g., CCC LOGISTICS PVT LTD)"
                            className="w-full rounded-lg border border-line bg-surface px-3 py-1.5 text-[12.5px] font-mono text-ink focus:border-accent focus:outline-none"
                          />
                        )}
                      </div>
                    )}
                  </Card>

                  {/* Step 2: Live Allocation & Split */}
                  {customerId && (
                    <Card className="p-5 space-y-4">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <h2 className="text-[12px] font-semibold text-ink-secondary uppercase tracking-wide">
                          2. Split across invoices
                        </h2>
                        <span className="text-[12px] text-ink-muted">
                          Supports lump sums, part payments, TDS, credit notes & advances
                        </span>
                      </div>

                      {/* Visual Equation Bar */}
                      <div className="rounded-xl border border-line bg-surface-subtle p-4 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] tabular-nums">
                          <span>
                            Received <strong className="font-semibold text-ink">{formatINR(activeTxn.amount)}</strong>
                          </span>
                          <span className="text-ink-muted">=</span>
                          <span>
                            Allocated <strong className="font-semibold text-accent">{formatINR(allocatedCash)}</strong>
                          </span>
                          {totalTds > 0 && (
                            <span className="text-info-text font-medium">+ {formatINR(totalTds)} TDS</span>
                          )}
                          {totalCn > 0 && (
                            <span className="text-warn-text font-medium">+ {formatINR(totalCn)} CN</span>
                          )}
                          <span className="text-ink-muted">|</span>
                          <span
                            className={classNames(
                              'font-semibold',
                              overAllocated
                                ? 'text-danger-text'
                                : remainingCash === 0
                                ? 'text-ok-text'
                                : 'text-warn-text'
                            )}
                          >
                            {overAllocated
                              ? `Over by ${formatINR(Math.abs(remainingCash))}`
                              : remainingCash === 0
                              ? 'Fully allocated'
                              : `${formatINR(remainingCash)} remaining`}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-stone-200">
                          <div
                            style={{ width: `${pctAllocated}%` }}
                            className={classNames(
                              'h-full transition-all duration-200',
                              overAllocated ? 'bg-rose-500' : remainingCash === 0 ? 'bg-emerald-600' : 'bg-accent'
                            )}
                          />
                        </div>
                      </div>

                      {/* Invoice Rows */}
                      {customerInvoices.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-line-strong p-5 text-center text-[13px] text-ink-muted">
                          No open invoices for {activeCust?.name}. Keep the entire {formatINR(activeTxn.amount)} as an unapplied advance.
                        </div>
                      ) : (
                        <div className="divide-y divide-line border border-line rounded-xl overflow-hidden">
                          {customerInvoices.map((inv) => {
                            const row = rows.find((r) => r.invoiceId === inv.id);
                            const checked = Boolean(row);
                            const openBal =
                              activeTxn.status === 'matched'
                                ? inv.amount
                                : metrics.getBalance(inv);
                            const liveCleared = (Number(row?.payAmount) || 0) + (Number(row?.tdsAmount) || 0) + (Number(row?.cnAmount) || 0);
                            const liveRemaining = Math.max(0, openBal - liveCleared);
                            const liveOver = Math.max(0, liveCleared - openBal);
                            return (
                              <div
                                key={inv.id}
                                className={classNames(
                                  'p-4 space-y-3 transition-colors',
                                  checked ? 'bg-surface' : 'bg-surface-subtle/60'
                                )}
                              >
                                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                  <label className="flex items-start gap-2.5 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      disabled={activeTxn.status === 'matched'}
                                      onChange={() => toggleInvoiceRow(inv)}
                                      className="mt-0.5 h-4 w-4 rounded accent-accent"
                                    />
                                    <div>
                                      <div className="flex items-center gap-2">
                                        <span className="text-[13.5px] font-semibold text-ink">{inv.id}</span>
                                        <span className="text-[12px] text-ink-muted">Due {formatDate(inv.dueDate)}</span>
                                      </div>
                                      <p className="text-[12px] text-ink-secondary tabular-nums">
                                        Invoice {formatINR(inv.amount)} · Open balance {formatINR(openBal)}
                                      </p>
                                      <p className={classNames('mt-1 text-[12px] font-semibold tabular-nums', liveOver ? 'text-danger-text' : liveRemaining === 0 ? 'text-ok-text' : 'text-accent')}>
                                        {liveOver ? `Over-allocated by ${formatINR(liveOver)}` : `Remaining after this split: ${formatINR(liveRemaining)}`}
                                      </p>
                                    </div>
                                  </label>

                                  {activeTxn.status !== 'matched' && (
                                    <div className="flex flex-wrap items-center gap-1.5 pl-6 sm:pl-0">
                                      <span className="text-[11px] text-ink-muted mr-0.5">Quick:</span>
                                      <button
                                        type="button"
                                        onClick={() => applyTdsChip(inv, 1)}
                                        className="rounded-md border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-secondary hover:border-accent hover:text-accent"
                                      >
                                        1% TDS
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => applyTdsChip(inv, 2)}
                                        className="rounded-md border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-secondary hover:border-accent hover:text-accent"
                                      >
                                        2% TDS
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => applyTdsChip(inv, 10)}
                                        className="rounded-md border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-secondary hover:border-accent hover:text-accent"
                                      >
                                        10% TDS
                                      </button>
                                      {activeCust?.creditNoteBalance > 0 && (
                                        <button
                                          type="button"
                                          onClick={() => applyCreditNoteChip(inv, activeCust.creditNoteBalance)}
                                          className="rounded-md border border-warn-border bg-warn-bg px-2 py-0.5 text-[11px] font-medium text-warn-text hover:opacity-90"
                                        >
                                          Apply {formatINR(activeCust.creditNoteBalance)} CN
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>

                                {checked && (
                                  <div className="grid grid-cols-1 gap-3 pl-6 sm:grid-cols-3">
                                    <div>
                                      <label className="block text-[11px] font-medium text-ink-muted mb-1">
                                        Bank payment (₹)
                                      </label>
                                      <input
                                        type="number"
                                        disabled={activeTxn.status === 'matched'}
                                        value={row.payAmount}
                                        onChange={(e) => updateRow(inv.id, 'payAmount', e.target.value)}
                                        className="w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[13px] tabular-nums text-ink focus:border-accent focus:outline-none disabled:bg-surface-subtle"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[11px] font-medium text-ink-muted mb-1">
                                        TDS deducted (₹)
                                      </label>
                                      <input
                                        type="number"
                                        disabled={activeTxn.status === 'matched'}
                                        value={row.tdsAmount}
                                        onChange={(e) => updateRow(inv.id, 'tdsAmount', e.target.value)}
                                        className="w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[13px] tabular-nums text-ink focus:border-accent focus:outline-none disabled:bg-surface-subtle"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[11px] font-medium text-ink-muted mb-1">
                                        Credit note offset (₹)
                                      </label>
                                      <input
                                        type="number"
                                        disabled={activeTxn.status === 'matched'}
                                        value={row.cnAmount}
                                        onChange={(e) => updateRow(inv.id, 'cnAmount', e.target.value)}
                                        className="w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[13px] tabular-nums text-ink focus:border-accent focus:outline-none disabled:bg-surface-subtle"
                                      />
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Unapplied Advance option */}
                      {activeTxn.status !== 'matched' && remainingCash > 0 && (
                        <label className="flex items-start gap-2.5 rounded-lg border border-info-border bg-info-bg p-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={keepAdvance}
                            onChange={(e) => setKeepAdvance(e.target.checked)}
                            className="mt-0.5 h-4 w-4 rounded accent-accent"
                          />
                          <div className="text-[12.5px] text-info-text">
                            <p className="font-medium">
                              Keep {formatINR(remainingCash)} as unapplied advance on {activeCust?.name}&apos;s ledger
                            </p>
                            <p className="opacity-85">Can be applied automatically when their next invoice is raised.</p>
                          </div>
                        </label>
                      )}

                      {activeTxn.status !== 'matched' && totalTds > 0 && (
                        <label className="flex items-center gap-2 text-[12.5px] text-ink-secondary cursor-pointer">
                          <input
                            type="checkbox"
                            checked={saveTdsRule}
                            onChange={(e) => setSaveTdsRule(e.target.checked)}
                            className="h-4 w-4 rounded accent-accent"
                          />
                          Remember that {activeCust?.name} deducts TDS in Agent Memory
                        </label>
                      )}

                      {/* Footer action */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-line">
                        {activeTxn.status === 'matched' ? (
                          <div className="flex items-center gap-2 text-[13px] font-medium text-ok-text">
                            <Check className="h-4 w-4" />
                            Reconciled and posted to customer ledger
                          </div>
                        ) : (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => ignorePayment(activeTxn.id, false)}
                            >
                              Mark as non-AR
                            </Button>
                            <Button
                              variant="primary"
                              disabled={!canConfirm}
                              onClick={handleConfirmAllocation}
                            >
                              <CheckCircle2 className="h-4 w-4" />
                              Confirm & reconcile
                            </Button>
                          </>
                        )}
                      </div>
                    </Card>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


