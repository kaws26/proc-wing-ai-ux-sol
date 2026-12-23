import React, { useMemo, useState } from 'react';
import {
  Ban,
  BookOpen,
  Landmark,
  Mail,
  MessageSquareText,
  Pencil,
  Percent,
  Plus,
  Search,
  Trash2,
  SlidersHorizontal,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { classNames } from '../utils/format';
import { Badge, Button, Card, Modal, Toggle } from '../components/ui';

const CATEGORIES = [
  { id: 'all', label: 'All rules' },
  { id: 'alias', label: 'Payment aliases' },
  { id: 'tax', label: 'Tax & TDS' },
  { id: 'contact', label: 'Contact updates' },
  { id: 'followup', label: 'Follow-up rules' },
  { id: 'reply', label: 'Reply patterns' },
  { id: 'non_ar', label: 'Non-AR credits' },
];

const CAT_META = {
  alias: { label: 'Payment alias', tone: 'accent', icon: Landmark },
  tax: { label: 'Tax & TDS', tone: 'info', icon: Percent },
  contact: { label: 'Contact update', tone: 'info', icon: Mail },
  followup: { label: 'Follow-up rule', tone: 'neutral', icon: SlidersHorizontal },
  reply: { label: 'Reply pattern', tone: 'warn', icon: MessageSquareText },
  non_ar: { label: 'Non-AR credit', tone: 'neutral', icon: Ban },
};

export default function MemoryView() {
  const { state, metrics, addMemoryRule, updateMemoryRule, deleteMemoryRule, showToast } = useAppStore();
  const [cat, setCat] = useState('all');
  const [query, setQuery] = useState('');

  // Add / Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [draftCat, setDraftCat] = useState('alias');
  const [draftRule, setDraftRule] = useState('');
  const [draftDetail, setDraftDetail] = useState('');

  const filtered = useMemo(() => {
    return state.memory
      .filter((m) => cat === 'all' || m.category === cat)
      .filter((m) => {
        if (!query.trim()) return true;
        const q = query.toLowerCase();
        return m.rule.toLowerCase().includes(q) || m.detail.toLowerCase().includes(q);
      });
  }, [state.memory, cat, query]);

  const openAdd = () => {
    setEditing(null);
    setDraftCat('alias');
    setDraftRule('');
    setDraftDetail('');
    setModalOpen(true);
  };

  const openEdit = (mem) => {
    setEditing(mem);
    setDraftCat(mem.category);
    setDraftRule(mem.rule);
    setDraftDetail(mem.detail);
    setModalOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!draftRule.trim()) return;
    if (editing) {
      updateMemoryRule(editing.id, {
        category: draftCat,
        rule: draftRule.trim(),
        detail: draftDetail.trim() || editing.detail,
      });
      showToast('Memory rule updated', 'ok');
    } else {
      addMemoryRule({
        category: draftCat,
        rule: draftRule.trim(),
        detail: draftDetail.trim() || 'Added manually from Agent Memory.',
        source: 'Taught by you · Today',
      });
      showToast('New rule saved to Agent Memory', 'ok');
    }
    setModalOpen(false);
  };

  return (
    <div className="mx-auto max-w-[1040px] px-4 py-6 sm:px-8 sm:py-8 space-y-6 fade-in">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-ink">Agent memory</h1>
          <p className="mt-0.5 text-[13px] text-ink-muted">
            Everything ProcWing has learned from your corrections — in plain English. Pause, edit, or delete anytime.
          </p>
        </div>
        <Button variant="primary" onClick={openAdd}>
          <Plus className="h-4 w-4" />
          Teach a rule
        </Button>
      </div>

      {/* Subtle explanation banner */}
      <Card className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-accent-soft/40 border-accent-border">
        <div className="flex items-start gap-2.5 text-[13px]">
          <BookOpen className="h-4 w-4 text-accent shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-ink">
              {metrics.activeRulesCount} active rule{metrics.activeRulesCount === 1 ? '' : 's'} reducing manual review
            </p>
            <p className="text-ink-secondary">
              Whenever you check &ldquo;Remember this&rdquo; in Replies or Payments, the new rule appears right here.
            </p>
          </div>
        </div>
        <div className="relative w-full sm:w-56 shrink-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search learned rules…"
            className="w-full rounded-lg border border-line bg-surface py-1.5 pl-8 pr-3 text-[12.5px] text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
          />
        </div>
      </Card>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCat(c.id)}
            className={classNames(
              'rounded-full px-3 py-1 text-[12px] font-medium border transition-colors',
              cat === c.id
                ? 'bg-ink text-white border-ink'
                : 'bg-surface text-ink-secondary border-line hover:bg-surface-subtle'
            )}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Rules List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <Card className="p-10 text-center">
            <p className="text-[14px] font-medium text-ink">No matching rules</p>
            <p className="mt-1 text-[13px] text-ink-muted">Try another category or teach ProcWing a new rule.</p>
          </Card>
        ) : (
          filtered.map((mem) => {
            const meta = CAT_META[mem.category] || CAT_META.followup;
            const Icon = meta.icon;
            return (
              <Card
                key={mem.id}
                className={classNames(
                  'p-4 sm:p-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between transition-opacity',
                  !mem.enabled && 'opacity-60'
                )}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-ink-secondary">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                      <span className="text-[11.5px] text-ink-muted">{mem.source}</span>
                      {mem.usedCount > 0 && (
                        <span className="text-[11.5px] text-ink-subtle tabular-nums">
                          · Applied {mem.usedCount} time{mem.usedCount === 1 ? '' : 's'}
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-[14px] font-medium text-ink">{mem.rule}</p>
                    <p className="mt-0.5 text-[12.5px] text-ink-secondary">{mem.detail}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                  <Toggle
                    label={`Toggle rule ${mem.id}`}
                    checked={mem.enabled}
                    onChange={(val) => updateMemoryRule(mem.id, { enabled: val })}
                  />
                  <button
                    type="button"
                    onClick={() => openEdit(mem)}
                    aria-label="Edit rule"
                    className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-muted hover:text-ink transition-colors"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMemoryRule(mem.id)}
                    aria-label="Delete rule"
                    className="rounded-lg p-1.5 text-ink-muted hover:bg-danger-bg hover:text-danger-text transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* Teach / Edit Rule Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit learned rule' : 'Teach ProcWing a rule'}
        subtitle="Write it in plain English — ProcWing applies it on future replies and bank statements."
      >
        <form onSubmit={handleSave} className="p-6 space-y-4">
          <div>
            <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">Category</label>
            <select
              value={draftCat}
              onChange={(e) => setDraftCat(e.target.value)}
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink focus:border-accent focus:outline-none"
            >
              {CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">
              Rule (plain English)
            </label>
            <input
              type="text"
              required
              value={draftRule}
              onChange={(e) => setDraftRule(e.target.value)}
              placeholder='e.g., Treat bank narration "SKT PVT LTD" as Sai Krishna Textiles.'
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink focus:border-accent focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">
              Why / context (optional)
            </label>
            <textarea
              rows={2}
              value={draftDetail}
              onChange={(e) => setDraftDetail(e.target.value)}
              placeholder="Short note so you remember why this rule exists."
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink focus:border-accent focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">
              {editing ? 'Save rule' : 'Add to memory'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
