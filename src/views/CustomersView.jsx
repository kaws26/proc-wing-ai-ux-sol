import React, { useMemo, useState } from 'react';
import { Building2, Mail, Phone, Search, UserRound } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { formatINR } from '../utils/format';
import { Badge, Button, Card } from '../components/ui';

export default function CustomersView() {
  const { state, customerMap, metrics, navigate } = useAppStore();
  const [query, setQuery] = useState('');
  const pendingByCustomer = useMemo(() => {
    const map = {};
    state.replies.filter((reply) => reply.status === 'pending' && (reply.suggestedEmailUpdate || reply.suggestedCustomerUpdate)).forEach((reply) => {
      map[reply.customerId] = [...(map[reply.customerId] || []), reply];
    });
    return map;
  }, [state.replies]);
  const customers = useMemo(() => state.customers.filter((customer) => {
    const q = query.trim().toLowerCase();
    return !q || [customer.name, customer.contactName, customer.email, customer.phone].some((value) => value?.toLowerCase().includes(q));
  }), [state.customers, query]);

  return <div className="mx-auto max-w-[1120px] space-y-6 px-4 py-6 sm:px-8 sm:py-8 fade-in">
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-medium text-accent">CUSTOMER DIRECTORY</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">Customers</h1><p className="mt-1 text-sm text-ink-secondary">Contact details and account context in one place. Proposed changes wait for your approval.</p></div><div className="relative w-full sm:w-72"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search customer or contact" className="w-full rounded-lg border border-line bg-surface py-2 pl-9 pr-3 text-sm focus:border-accent focus:outline-none" /></div></header>
    <Card className="overflow-hidden"><div className="grid grid-cols-[minmax(180px,1.1fr)_minmax(220px,1.2fr)_minmax(110px,.6fr)_minmax(130px,.7fr)_auto] gap-4 border-b border-line bg-surface-subtle px-5 py-3 text-[10px] font-semibold uppercase tracking-wider text-ink-muted max-md:hidden"><span>Customer</span><span>Primary contact</span><span>Open balance</span><span>Account notes</span><span /></div>
      <div className="divide-y divide-line">{customers.map((customer) => {
        const invoices = state.invoices.filter((invoice) => invoice.customerId === customer.id && invoice.status !== 'settled');
        const openBalance = invoices.reduce((sum, invoice) => sum + metrics.getBalance(invoice), 0);
        const pending = pendingByCustomer[customer.id] || [];
        return <div key={customer.id} className="grid gap-3 px-4 py-4 sm:px-5 md:grid-cols-[minmax(180px,1.1fr)_minmax(220px,1.2fr)_minmax(110px,.6fr)_minmax(130px,.7fr)_auto] md:items-center md:gap-4">
          <div className="flex items-start gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-ink-secondary"><Building2 className="h-4 w-4" /></span><div><p className="text-[13.5px] font-semibold">{customer.name}</p><p className="text-[11.5px] text-ink-muted">{invoices.length} open invoice{invoices.length === 1 ? '' : 's'}</p></div></div>
          <div className="space-y-1 text-[12.5px]"><p className="flex items-center gap-2"><UserRound className="h-3.5 w-3.5 text-ink-muted" />{customer.contactName}</p><p className="flex items-center gap-2 text-ink-secondary"><Mail className="h-3.5 w-3.5 text-ink-muted" />{customer.email}</p><p className="flex items-center gap-2 text-ink-secondary"><Phone className="h-3.5 w-3.5 text-ink-muted" />{customer.phone}</p></div>
          <div className="text-[13px] font-semibold tabular-nums">{formatINR(openBalance)}</div><p className="text-[12px] text-ink-secondary">{customer.notes || '—'}</p><div className="flex flex-wrap items-center gap-2">{pending.length > 0 && <Badge tone="warn">{pending.length} change{pending.length === 1 ? '' : 's'} for approval</Badge>}<Button size="sm" variant="secondary" onClick={() => pending[0] ? navigate('replies', { replyId: pending[0].id }) : navigate('invoices', { invoiceFilter: 'all' })}>{pending.length ? 'Review change' : 'View invoices'}</Button></div>
          {pending.length > 0 && <div className="rounded-lg border border-warn-border bg-warn-bg p-3 text-[12px] text-warn-text md:col-start-2 md:col-span-4"><p className="font-semibold">Proposed update — approval required</p>{pending.map((reply) => <p key={reply.id} className="mt-1">{reply.suggestedEmailUpdate ? `Email: ${customer.email} → ${reply.suggestedEmailUpdate}` : ''}{reply.suggestedCustomerUpdate ? `${reply.suggestedEmailUpdate ? ' · ' : ''}${Object.entries(reply.suggestedCustomerUpdate).map(([key, value]) => `${key}: ${customer[key] || 'not set'} → ${value}`).join(' · ')}` : ''}</p>)}</div>}
        </div>;
      })}{customers.length === 0 && <div className="p-10 text-center text-sm text-ink-muted">No customers match that search.</div>}</div>
    </Card>
  </div>;
}
