import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import {
  SEED_CUSTOMERS,
  SEED_INVOICES,
  SEED_PLAYBOOKS,
  SEED_GUARDRAILS,
  SEED_REPLIES,
  SEED_PAYMENTS,
  SEED_MEMORY,
} from '../data/seed';
import { formatINR } from '../utils/format';

const STORAGE_KEY = 'procwing-ar-mockup-v2';

function getInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.invoices && parsed.payments && parsed.replies) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    customers: SEED_CUSTOMERS,
    invoices: SEED_INVOICES,
    playbooks: SEED_PLAYBOOKS,
    guardrails: SEED_GUARDRAILS,
    replies: SEED_REPLIES,
    payments: SEED_PAYMENTS,
    memory: SEED_MEMORY,
    activity: [
      { id: 'ACT-1', time: '08:12', text: 'Auto-matched 5 exact UTR/name payments (₹13,44,210).' },
      { id: 'ACT-2', time: '08:05', text: 'Paused INV-139 after freight charge dispute from Annapurna Foods.' },
      { id: 'ACT-3', time: '07:48', text: 'Logged 3 promises and flagged 12 replies for your review.' },
    ],
  };
}

const AppStoreContext = createContext(null);

export function AppStoreProvider({ children }) {
  const [state, setState] = useState(getInitialState);
  const [toast, setToast] = useState(null);

  // Navigation & deep-link focus
  const [activeView, setActiveView] = useState('today');
  const [selectedReplyId, setSelectedReplyId] = useState(null);
  const [selectedPaymentId, setSelectedPaymentId] = useState(null);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState(null);
  const [invoiceFocusFilter, setInvoiceFocusFilter] = useState(null);
  const [commandOpen, setCommandOpen] = useState(false);

  // Persist changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  const showToast = useCallback((message, tone = 'default') => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 3400);
  }, []);

  const navigate = useCallback((view, options = {}) => {
    setActiveView(view);
    if (options.replyId) setSelectedReplyId(options.replyId);
    if (options.paymentId) setSelectedPaymentId(options.paymentId);
    if (options.invoiceId) setSelectedInvoiceId(options.invoiceId);
    if (options.invoiceFilter !== undefined) setInvoiceFocusFilter(options.invoiceFilter);
  }, []);

  const addMemoryRule = useCallback(({ category, rule, detail, source, customerId = null }) => {
    setState((prev) => ({
      ...prev,
      memory: [
        {
          id: `MEM-${Date.now().toString().slice(-4)}`,
          category,
          rule,
          detail: detail || 'Saved directly from your workflow correction.',
          source: source || 'Learned from your correction · Today',
          usedCount: 0,
          enabled: true,
          customerId,
        },
        ...prev.memory,
      ],
    }));
  }, []);

  const updateMemoryRule = useCallback((id, patch) => {
    setState((prev) => ({
      ...prev,
      memory: prev.memory.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
  }, []);

  const deleteMemoryRule = useCallback((id) => {
    setState((prev) => ({
      ...prev,
      memory: prev.memory.filter((m) => m.id !== id),
    }));
    showToast('Rule removed from Agent Memory');
  }, [showToast]);

  const startFollowups = useCallback(({ invoiceIds, playbookId, startWhen = 'now' }) => {
    setState((prev) => {
      const idSet = new Set(invoiceIds);
      const pb = prev.playbooks.find((p) => p.id === playbookId);
      const whenLabel = startWhen === 'now' ? 'Active · Step 1 sent' : startWhen === 'tomorrow' ? 'Scheduled · Tomorrow 9:30 AM' : 'Scheduled after promise date';
      return {
        ...prev,
        invoices: prev.invoices.map((inv) =>
          idSet.has(inv.id)
            ? {
                ...inv,
                playbookId,
                followupStatus: 'active',
                stepReached: Math.max(inv.stepReached || 0, startWhen === 'now' ? 1 : 0),
                lastAction: whenLabel,
              }
            : inv
        ),
        activity: [
          {
            id: `ACT-${Date.now()}`,
            time: 'Now',
            text: `Started "${pb?.name || playbookId}" for ${invoiceIds.length} invoice${invoiceIds.length === 1 ? '' : 's'}.`,
          },
          ...prev.activity,
        ],
      };
    });
    showToast(`Started follow-up for ${invoiceIds.length} invoice${invoiceIds.length === 1 ? '' : 's'}`, 'ok');
  }, [showToast]);

  const pauseFollowups = useCallback((invoiceIds) => {
    setState((prev) => {
      const idSet = new Set(invoiceIds);
      return {
        ...prev,
        invoices: prev.invoices.map((inv) =>
          idSet.has(inv.id) ? { ...inv, followupStatus: 'paused', lastAction: 'Paused by you · Today' } : inv
        ),
      };
    });
    showToast(`Paused follow-up on ${invoiceIds.length} invoice${invoiceIds.length === 1 ? '' : 's'}`);
  }, [showToast]);

  const updateCustomerEmail = useCallback((customerId, newEmail, remember = true) => {
    setState((prev) => {
      const cust = prev.customers.find((c) => c.id === customerId);
      const newMemory = remember && cust
        ? [
            {
              id: `MEM-${Date.now().toString().slice(-4)}`,
              category: 'contact',
              rule: `Always email ${cust.name} at ${newEmail} instead of ${cust.email}.`,
              detail: 'Replaces unmonitored AP inbox for all future reminders.',
              source: 'Learned from reply review · Today',
              usedCount: 0,
              enabled: true,
              customerId,
            },
            ...prev.memory,
          ]
        : prev.memory;
      return {
        ...prev,
        customers: prev.customers.map((c) =>
          c.id === customerId ? { ...c, email: newEmail, newEmailSuggested: undefined, contactWarning: undefined } : c
        ),
        memory: newMemory,
      };
    });
    showToast(remember ? 'Updated email & saved to Memory' : 'Contact email updated', 'ok');
  }, [showToast]);

  const resolveReply = useCallback(({ replyId, category, promiseDate, disputeReason, pauseInvoice, learnRule, emailUpdate, customerUpdate }) => {
    setState((prev) => {
      const rep = prev.replies.find((r) => r.id === replyId);
      if (!rep) return prev;
      const cust = prev.customers.find((c) => c.id === rep.customerId);
      const nextCategory = category || rep.category;
      const nextInvoices = prev.invoices.map((inv) => {
        if (!rep.invoiceIds.includes(inv.id)) return inv;
        let nextStatus = inv.status;
        let nextFollowup = inv.followupStatus;
        let nextPromise = inv.promiseDate;
        if (nextCategory === 'promise' && promiseDate) {
          nextStatus = inv.status === 'settled' ? 'settled' : 'promised';
          nextPromise = promiseDate;
          nextFollowup = 'paused';
        } else if (nextCategory === 'dispute') {
          nextStatus = inv.status === 'settled' ? 'settled' : 'disputed';
          nextFollowup = 'paused';
        } else if (pauseInvoice) {
          nextFollowup = 'paused';
        }
        return {
          ...inv,
          status: nextStatus,
          promiseDate: nextPromise,
          followupStatus: nextFollowup,
          lastAction: `Reviewed · Today`,
        };
      });

      let nextCustomers = prev.customers;
      if (emailUpdate || customerUpdate) {
        nextCustomers = prev.customers.map((c) =>
          c.id === rep.customerId ? { ...c, ...(customerUpdate || {}), ...(emailUpdate ? { email: emailUpdate } : {}), newEmailSuggested: undefined, contactWarning: undefined } : c
        );
      }

      let nextMemory = prev.memory;
      if (learnRule) {
        nextMemory = [
          {
            id: `MEM-${Date.now().toString().slice(-4)}`,
            category: nextCategory === 'paid' ? 'alias' : emailUpdate || customerUpdate ? 'contact' : 'reply',
            rule: learnRule,
            detail: cust ? `Applied for ${cust.name}.` : 'Applied across incoming replies.',
            source: 'Learned from reply review · Today',
            usedCount: 0,
            enabled: true,
            customerId: rep.customerId,
          },
          ...prev.memory,
        ];
      }

      return {
        ...prev,
        customers: nextCustomers,
        invoices: nextInvoices,
        memory: nextMemory,
        replies: prev.replies.map((r) =>
          r.id === replyId
            ? {
                ...r,
                category: nextCategory,
                extractedPromiseDate: promiseDate ?? r.extractedPromiseDate,
                disputeReason: disputeReason ?? r.disputeReason,
                needsReview: false,
                status: 'confirmed',
              }
            : r
        ),
        activity: [
          {
            id: `ACT-${Date.now()}`,
            time: 'Now',
            text: `Confirmed ${cust?.name || ''} reply (${rep.invoiceIds.join(', ')}) as ${nextCategory}.`,
          },
          ...prev.activity,
        ],
      };
    });
    showToast(learnRule ? 'Reply confirmed & rule saved to Memory' : 'Reply confirmed', 'ok');
  }, [showToast]);

  const allocatePayment = useCallback(({ paymentId, customerId, allocations, unappliedAdvance = 0, saveAlias, aliasText, saveTdsRule }) => {
    setState((prev) => {
      const txn = prev.payments.find((p) => p.id === paymentId);
      if (!txn) return prev;
      const cust = prev.customers.find((c) => c.id === customerId);

      const nextInvoices = prev.invoices.map((inv) => {
        const alloc = allocations.find((a) => a.invoiceId === inv.id);
        if (!alloc) return inv;
        const payAdd = Number(alloc.payAmount) || 0;
        const tdsAdd = Number(alloc.tdsAmount) || 0;
        const cnAdd = Number(alloc.cnAmount) || 0;
        const newPaid = (inv.paidAmount || 0) + payAdd;
        const newTds = (inv.tdsAmount || 0) + tdsAdd;
        const newCn = (inv.cnAmount || 0) + cnAdd;
        const totalCleared = newPaid + newTds + newCn;
        const settled = totalCleared >= inv.amount - 1;
        return {
          ...inv,
          paidAmount: newPaid,
          tdsAmount: newTds,
          cnAmount: newCn,
          status: settled ? 'settled' : 'partial',
          followupStatus: settled ? 'completed' : 'paused',
          lastAction: settled
            ? tdsAdd > 0
              ? `Settled (incl. ${formatINR(tdsAdd)} TDS)`
              : cnAdd > 0
              ? `Settled (incl. ${formatINR(cnAdd)} CN)`
              : `Reconciled · ${txn.id}`
            : `Part paid ${formatINR(payAdd)} · ${txn.id}`,
        };
      });

      // Close reply reviews waiting on this transaction once their invoices
      // are fully cleared by the allocation.
      const allocatedInvoiceIds = new Set(allocations.map((a) => a.invoiceId));
      const nextReplies = prev.replies.map((reply) => {
        const linkedToTxn = reply.linkedPaymentId === paymentId;
        const linkedToAllocation = reply.invoiceIds.some((id) => allocatedInvoiceIds.has(id));
        if (!linkedToTxn && !linkedToAllocation) return reply;
        const allCleared = reply.invoiceIds.every((id) => {
          const invoice = nextInvoices.find((inv) => inv.id === id);
          return invoice && invoice.status === 'settled';
        });
        if (!allCleared) return reply;
        return {
          ...reply,
          category: 'paid',
          needsReview: false,
          status: 'confirmed',
          agentSummary: `Payment confirmed and allocated from ${paymentId}. Reply closed as already paid.`,
          suggestedAction: 'Closed — payment reconciled to invoice.',
        };
      });

      const nextCustomers = prev.customers.map((c) => {
        if (c.id !== customerId) return c;
        return {
          ...c,
          advanceBalance: (c.advanceBalance || 0) + (Number(unappliedAdvance) || 0),
          aliases: saveAlias && aliasText && !c.aliases.includes(aliasText) ? [...c.aliases, aliasText] : c.aliases,
        };
      });

      let nextMemory = prev.memory;
      if (saveAlias && aliasText && cust) {
        const already = nextMemory.some((m) => m.rule.toLowerCase().includes(aliasText.toLowerCase()));
        if (!already) {
          nextMemory = [
            {
              id: `MEM-${Date.now().toString().slice(-4)}`,
              category: 'alias',
              rule: `Treat bank narration "${aliasText}" as ${cust.name}.`,
              detail: 'Auto-matches incoming NEFT/RTGS/UPI transfers with this sender label.',
              source: 'Learned from payment match · Today',
              usedCount: 1,
              enabled: true,
              customerId,
            },
            ...nextMemory,
          ];
        }
      }
      if (saveTdsRule && cust) {
        const already = nextMemory.some((m) => m.category === 'tax' && m.customerId === cust.id);
        if (!already) {
          nextMemory = [
            {
              id: `MEM-${(Date.now() + 1).toString().slice(-4)}`,
              category: 'tax',
              rule: `Expect TDS deduction on payments from ${cust.name}.`,
              detail: 'Suggests TDS split automatically during bank reconciliation.',
              source: 'Learned from payment split · Today',
              usedCount: 1,
              enabled: true,
              customerId,
            },
            ...nextMemory,
          ];
        }
      }

      return {
        ...prev,
        customers: nextCustomers,
        invoices: nextInvoices,
        replies: nextReplies,
        memory: nextMemory,
        payments: prev.payments.map((p) =>
          p.id === paymentId
            ? {
                ...p,
                status: 'matched',
                confidence: 'high',
                suggestedCustomerId: customerId,
                allocations,
                unappliedAdvance: Number(unappliedAdvance) || 0,
              }
            : p
        ),
        activity: [
          {
            id: `ACT-${Date.now()}`,
            time: 'Now',
            text: `Reconciled ${formatINR(txn.amount)} from ${cust?.name || 'customer'} (${allocations.length} invoice${allocations.length === 1 ? '' : 's'}).`,
          },
          ...prev.activity,
        ],
      };
    });
    showToast(saveAlias ? 'Payment reconciled & alias saved to Memory' : 'Payment reconciled', 'ok');
  }, [showToast]);

  const ignorePayment = useCallback((paymentId, rememberRule = true) => {
    setState((prev) => {
      const txn = prev.payments.find((p) => p.id === paymentId);
      if (!txn) return prev;
      let nextMemory = prev.memory;
      if (rememberRule) {
        const already = nextMemory.some((m) => m.rule.toLowerCase().includes(txn.narration.toLowerCase()));
        if (!already) {
          nextMemory = [
            {
              id: `MEM-${Date.now().toString().slice(-4)}`,
              category: 'non_ar',
              rule: `Auto-ignore bank credits containing "${txn.narration}".`,
              detail: 'Classified as non-customer / non-AR entry.',
              source: 'Learned from your correction · Today',
              usedCount: 1,
              enabled: true,
              customerId: null,
            },
            ...nextMemory,
          ];
        }
      }
      return {
        ...prev,
        memory: nextMemory,
        payments: prev.payments.map((p) => (p.id === paymentId ? { ...p, status: 'ignored' } : p)),
      };
    });
    showToast(rememberRule ? 'Ignored & saved rule to Memory' : 'Marked as non-AR / ignored');
  }, [showToast]);

  const savePlaybook = useCallback((updated) => {
    setState((prev) => {
      const exists = prev.playbooks.some((p) => p.id === updated.id);
      return {
        ...prev,
        playbooks: exists
          ? prev.playbooks.map((p) => (p.id === updated.id ? updated : p))
          : [...prev.playbooks, updated],
      };
    });
    showToast(`Saved "${updated.name}" playbook`, 'ok');
  }, [showToast]);

  const updateGuardrails = useCallback((patch) => {
    setState((prev) => ({ ...prev, guardrails: { ...prev.guardrails, ...patch } }));
    showToast('Follow-up guardrails updated');
  }, [showToast]);

  const resetDemo = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setState({
      customers: SEED_CUSTOMERS,
      invoices: SEED_INVOICES,
      playbooks: SEED_PLAYBOOKS,
      guardrails: SEED_GUARDRAILS,
      replies: SEED_REPLIES,
      payments: SEED_PAYMENTS,
      memory: SEED_MEMORY,
      activity: [
        { id: 'ACT-1', time: '08:12', text: 'Auto-matched 5 exact UTR/name payments (₹13,44,210).' },
        { id: 'ACT-2', time: '08:05', text: 'Paused INV-139 after freight charge dispute from Annapurna Foods.' },
        { id: 'ACT-3', time: '07:48', text: 'Logged 3 promises and flagged 12 replies for your review.' },
      ],
    });
    setSelectedReplyId(null);
    setSelectedPaymentId(null);
    showToast('Demo data reset to starting state');
  }, [showToast]);

  // Derived metrics & lookups
  const customerMap = useMemo(() => {
    const map = {};
    state.customers.forEach((c) => { map[c.id] = c; });
    return map;
  }, [state.customers]);

  const metrics = useMemo(() => {
    const totalBilled = state.invoices.reduce((s, i) => s + i.amount, 0);
    const collectedSettled = state.invoices.reduce((s, i) => s + (i.paidAmount || 0) + (i.tdsAmount || 0) + (i.cnAmount || 0), 0);
    const unallocatedCash = state.payments
      .filter((p) => p.status === 'needs_split' || p.status === 'needs_match')
      .reduce((s, p) => s + p.amount, 0);
    const openInvoices = state.invoices.filter((i) => i.status !== 'settled');
    const getBalance = (i) => Math.max(0, i.amount - (i.paidAmount || 0) - (i.tdsAmount || 0) - (i.cnAmount || 0));

    const openTotal = openInvoices.reduce((s, i) => s + getBalance(i), 0);
    const inBank = {};
    state.payments
      .filter((p) => p.status === 'needs_split' || p.status === 'needs_match')
      .forEach((p) => (p.suggestedAllocations || []).forEach((a) => {
        inBank[a.invoiceId] = (inBank[a.invoiceId] || 0) + a.payAmount;
      }));
    const stillDue = (i) => Math.max(0, getBalance(i) - (inBank[i.id] || 0));

    const promisedDec = openInvoices
      .filter((i) => i.status === 'promised' && i.promiseDate && i.promiseDate <= '2026-12-31')
      .reduce((s, i) => s + stillDue(i), 0);
    const promisedJan = openInvoices
      .filter((i) => i.status === 'promised' && i.promiseDate && i.promiseDate > '2026-12-31')
      .reduce((s, i) => s + stillDue(i), 0);
    const disputedTotal = openInvoices
      .filter((i) => i.status === 'disputed')
      .reduce((s, i) => s + getBalance(i), 0);
    const brokenTotal = openInvoices
      .filter((i) => i.status === 'broken')
      .reduce((s, i) => s + getBalance(i), 0);

    const repliesNeedingReview = state.replies.filter((r) => r.needsReview && r.status === 'pending').length;
    const paymentsNeedingAction = state.payments.filter((p) => p.status === 'needs_split' || p.status === 'needs_match').length;
    const finalStepEscalations = state.invoices.filter((i) => i.status !== 'settled' && i.status !== 'disputed' && (i.stepReached || 0) >= 3).length;
    const customerChangesNeedingApproval = state.replies.filter((r) => r.status === 'pending' && !r.needsReview && (r.suggestedEmailUpdate || r.suggestedCustomerUpdate)).length;
    const nonArPending = state.payments.filter((p) => p.status === 'non_ar').length;
    const disputesOpen = openInvoices.filter((i) => i.status === 'disputed').length;
    const followupsReady = state.invoices.filter((i) => i.status !== 'settled' && i.followupStatus === 'not_started').length;
    const totalNeedsMeera = repliesNeedingReview + paymentsNeedingAction + finalStepEscalations + customerChangesNeedingApproval;

    return {
      totalBilled,
      collectedSettled,
      unallocatedCash,
      openTotal,
      promisedDec,
      promisedJan,
      disputedTotal,
      brokenTotal,
      repliesNeedingReview,
      paymentsNeedingAction,
      finalStepEscalations,
      customerChangesNeedingApproval,
      nonArPending,
      disputesOpen,
      followupsReady,
      totalNeedsMeera,
      activeRulesCount: state.memory.filter((m) => m.enabled).length,
      getBalance,
    };
  }, [state.invoices, state.payments, state.replies, state.memory]);

  const value = {
    state,
    customerMap,
    metrics,
    toast,
    activeView,
    selectedReplyId,
    setSelectedReplyId,
    selectedPaymentId,
    setSelectedPaymentId,
    selectedInvoiceId,
    setSelectedInvoiceId,
    invoiceFocusFilter,
    setInvoiceFocusFilter,
    commandOpen,
    setCommandOpen,
    navigate,
    showToast,
    startFollowups,
    pauseFollowups,
    updateCustomerEmail,
    resolveReply,
    allocatePayment,
    ignorePayment,
    savePlaybook,
    updateGuardrails,
    addMemoryRule,
    updateMemoryRule,
    deleteMemoryRule,
    resetDemo,
  };

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
}

export function useAppStore() {
  const ctx = useContext(AppStoreContext);
  if (!ctx) throw new Error('useAppStore must be used within AppStoreProvider');
  return ctx;
}
