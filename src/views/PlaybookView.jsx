import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Mail,
  Phone,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  MessageSquare,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { fillTemplate, classNames } from '../utils/format';
import { Badge, Button, Card, Toggle } from '../components/ui';

const MERGE_TAGS = ['{contact_name}', '{invoice_no}', '{amount_inr}', '{due_date}'];

const TONE_REWRITES = {
  warm: {
    prefix: 'Hi {contact_name},\n\nHope your week is going well. ',
    signoff: '\n\nWarm regards,\nMeera · Accounts Receivable',
    adj: 'just a quick gentle reminder',
  },
  balanced: {
    prefix: 'Dear {contact_name},\n\n',
    signoff: '\n\nRegards,\nAccounts Receivable',
    adj: 'a friendly reminder',
  },
  firm: {
    prefix: 'Dear {contact_name},\n\n',
    signoff: '\n\nRegards,\nAccounts Receivable · Urgent',
    adj: 'an overdue notice requiring immediate attention',
  },
};

export default function PlaybookView() {
  const { state, customerMap, savePlaybook, updateGuardrails, showToast } = useAppStore();
  const [selectedId, setSelectedId] = useState(state.playbooks[0]?.id || 'standard');
  const [draft, setDraft] = useState(() => structuredClone(state.playbooks[0]));
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [previewInvId, setPreviewInvId] = useState('INV-101');
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    const found = state.playbooks.find((p) => p.id === selectedId) || state.playbooks[0];
    if (found) {
      setDraft(structuredClone(found));
      setActiveStepIdx(0);
      setDirty(false);
    }
  }, [selectedId]);

  const activeStep = draft?.steps[activeStepIdx] || draft?.steps[0];
  const previewInv = state.invoices.find((i) => i.id === previewInvId) || state.invoices[0];
  const previewCust = previewInv ? customerMap[previewInv.customerId] : null;

  const updateStep = (idx, patch) => {
    setDraft((prev) => ({
      ...prev,
      steps: prev.steps.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    }));
    setDirty(true);
  };

  const applyTone = (tone) => {
    const cfg = TONE_REWRITES[tone];
    if (!cfg || !draft) return;
    setDraft((prev) => ({
      ...prev,
      tone,
      steps: prev.steps.map((s, idx) => {
        if (idx === 0) {
          return {
            ...s,
            subject:
              tone === 'warm'
                ? 'Quick check-in on {invoice_no}'
                : tone === 'firm'
                ? 'Action required: overdue invoice {invoice_no}'
                : 'Payment reminder: {invoice_no}',
            body: `${cfg.prefix}This is ${cfg.adj} that invoice {invoice_no} for Rs {amount_inr}, due on {due_date}, is still open.\n\nCould you please share when we can expect payment?${cfg.signoff}`,
          };
        }
        return s;
      }),
    }));
    setDirty(true);
    showToast(`Tone switched to "${tone}"`);
  };

  const addStep = () => {
    const lastDay = draft.steps[draft.steps.length - 1]?.day ?? 0;
    const newStep = {
      step: draft.steps.length + 1,
      name: `Escalation step ${draft.steps.length + 1}`,
      day: lastDay + 4,
      channel: 'email+call',
      subject: 'Checking status on overdue {invoice_no}',
      body: 'Dear {contact_name},\n\nWe have not heard back regarding invoice {invoice_no} for Rs {amount_inr} (due {due_date}). Please share the payment update today.\n\nRegards,\nAccounts Receivable',
    };
    setDraft((prev) => ({ ...prev, steps: [...prev.steps, newStep] }));
    setActiveStepIdx(draft.steps.length);
    setDirty(true);
  };

  const removeStep = (idx) => {
    if (draft.steps.length <= 1) return;
    const nextSteps = draft.steps.filter((_, i) => i !== idx).map((s, i) => ({ ...s, step: i + 1 }));
    setDraft((prev) => ({ ...prev, steps: nextSteps }));
    setActiveStepIdx(Math.max(0, idx - 1));
    setDirty(true);
  };

  const moveStep = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.steps.length) return;
    const arr = [...draft.steps];
    [arr[idx], arr[target]] = [arr[target], arr[idx]];
    setDraft((prev) => ({ ...prev, steps: arr.map((s, i) => ({ ...s, step: i + 1 })) }));
    setActiveStepIdx(target);
    setDirty(true);
  };

  const insertMergeTag = (tag) => {
    updateStep(activeStepIdx, { body: `${activeStep.body} ${tag}` });
  };

  const handleSave = () => {
    savePlaybook(draft);
    setDirty(false);
  };

  const handleDiscard = () => {
    const orig = state.playbooks.find((p) => p.id === selectedId);
    if (orig) setDraft(structuredClone(orig));
    setDirty(false);
  };

  return (
    <div className="mx-auto max-w-[1160px] px-4 py-6 sm:px-8 sm:py-8 space-y-6 fade-in pb-16">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-ink">Follow-up playbook</h1>
          <p className="mt-0.5 text-[13px] text-ink-muted">
            Control steps, timing, channels, tone, and safety rules for how ProcWing chases customers.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {dirty && (
            <Button variant="ghost" onClick={handleDiscard}>
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
          )}
          <Button variant="primary" disabled={!dirty} onClick={handleSave}>
            <Save className="h-3.5 w-3.5" />
            Save changes
          </Button>
        </div>
      </div>

      {/* Playbook Selector Pills */}
      <div className="flex flex-wrap gap-2">
        {state.playbooks.map((pb) => (
          <button
            key={pb.id}
            type="button"
            onClick={() => setSelectedId(pb.id)}
            className={classNames(
              'rounded-xl border px-4 py-2.5 text-left transition-colors',
              selectedId === pb.id
                ? 'border-accent bg-accent-soft/60 text-ink'
                : 'border-line bg-surface text-ink-secondary hover:bg-surface-subtle'
            )}
          >
            <div className="flex items-center gap-2">
              <span className="text-[13.5px] font-semibold text-ink">{pb.name}</span>
              {pb.isDefault && <Badge tone="accent">Default</Badge>}
            </div>
            <p className="mt-0.5 text-[12px] text-ink-muted">{pb.steps.length} steps · {pb.tone} tone</p>
          </button>
        ))}
      </div>

      {/* Tone Selector */}
      <Card className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[13.5px] font-semibold text-ink">Overall tone</h2>
          <p className="text-[12.5px] text-ink-muted">
            Changes the wording of Step 1 immediately — preview updates on the right.
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-line bg-surface-subtle p-0.5">
          {[
            { id: 'warm', label: 'Warm & polite' },
            { id: 'balanced', label: 'Balanced' },
            { id: 'firm', label: 'Direct & firm' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => applyTone(t.id)}
              className={classNames(
                'rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors',
                draft?.tone === t.id ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </Card>

      {/* Main 3-Column Editor Layout */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Step Timeline (Left) */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-semibold text-ink-secondary uppercase tracking-wide">
              Sequence steps
            </h2>
            <Button size="sm" variant="ghost" onClick={addStep}>
              <Plus className="h-3.5 w-3.5" />
              Add step
            </Button>
          </div>

          <div className="space-y-2.5">
            {draft?.steps.map((s, idx) => {
              const isSelected = idx === activeStepIdx;
              const ChannelIcon =
                s.channel === 'call' ? Phone : s.channel === 'whatsapp' ? MessageSquare : Mail;
              return (
                <div
                  key={`${s.step}-${idx}`}
                  onClick={() => setActiveStepIdx(idx)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && setActiveStepIdx(idx)}
                  className={classNames(
                    'rounded-xl border p-3.5 transition-colors',
                    isSelected
                      ? 'border-accent bg-surface ring-1 ring-accent-border'
                      : 'border-line bg-surface hover:bg-surface-subtle'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={classNames(
                          'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11.5px] font-semibold',
                          isSelected ? 'bg-accent text-white' : 'bg-surface-muted text-ink-secondary'
                        )}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-semibold text-ink truncate">{s.name}</p>
                        <p className="text-[12px] text-ink-muted flex items-center gap-1.5 mt-0.5">
                          <ChannelIcon className="h-3 w-3" />
                          Day {s.day} · {s.channel === 'email+call' ? 'Email + Call' : s.channel}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveStep(idx, -1)}
                        aria-label="Move step up"
                        className="rounded p-1 text-ink-muted hover:bg-surface-muted disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draft.steps.length - 1}
                        onClick={() => moveStep(idx, 1)}
                        aria-label="Move step down"
                        className="rounded p-1 text-ink-muted hover:bg-surface-muted disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      {draft.steps.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeStep(idx)}
                          aria-label="Remove step"
                          className="rounded p-1 text-ink-muted hover:bg-danger-bg hover:text-danger-text"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Step Template Editor + Live Preview (Right) */}
        {activeStep && (
          <div className="lg:col-span-8 space-y-5">
            <Card className="p-5 space-y-4">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <div className="sm:col-span-1">
                  <label className="block text-[12px] font-medium text-ink-secondary mb-1">Step name</label>
                  <input
                    type="text"
                    value={activeStep.name}
                    onChange={(e) => updateStep(activeStepIdx, { name: e.target.value })}
                    className="w-full rounded-lg border border-line bg-surface px-3 py-1.5 text-[13px] text-ink focus:border-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-ink-secondary mb-1">Send on day</label>
                  <input
                    type="number"
                    min={0}
                    value={activeStep.day}
                    onChange={(e) => updateStep(activeStepIdx, { day: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-full rounded-lg border border-line bg-surface px-3 py-1.5 text-[13px] tabular-nums text-ink focus:border-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-ink-secondary mb-1">Channel</label>
                  <select
                    value={activeStep.channel}
                    onChange={(e) => updateStep(activeStepIdx, { channel: e.target.value })}
                    className="w-full rounded-lg border border-line bg-surface px-3 py-1.5 text-[13px] text-ink focus:border-accent focus:outline-none"
                  >
                    <option value="email">Email</option>
                    <option value="email+call">Email + Call task</option>
                    <option value="whatsapp">WhatsApp nudge</option>
                    <option value="call">Phone call task</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-ink-secondary mb-1">Subject line</label>
                <input
                  type="text"
                  value={activeStep.subject}
                  onChange={(e) => updateStep(activeStepIdx, { subject: e.target.value })}
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <label className="text-[12px] font-medium text-ink-secondary">Message body</label>
                  <div className="flex flex-wrap gap-1">
                    {MERGE_TAGS.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => insertMergeTag(tag)}
                        className="rounded border border-line bg-surface-subtle px-1.5 py-0.5 text-[11px] font-mono text-accent hover:bg-accent-soft"
                      >
                        +{tag}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={6}
                  value={activeStep.body}
                  onChange={(e) => updateStep(activeStepIdx, { body: e.target.value })}
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] leading-relaxed text-ink focus:border-accent focus:outline-none"
                />
              </div>
            </Card>

            {/* Live Customer Preview */}
            <Card className="overflow-hidden">
              <div className="flex flex-col gap-2 border-b border-line bg-surface-subtle px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-[12.5px] font-semibold text-ink flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-accent" />
                  Live preview
                </span>
                <select
                  value={previewInvId}
                  onChange={(e) => setPreviewInvId(e.target.value)}
                  className="rounded-md border border-line bg-surface px-2.5 py-1 text-[12px] text-ink focus:border-accent focus:outline-none"
                >
                  {state.invoices.slice(0, 12).map((i) => (
                    <option key={i.id} value={i.id}>
                      {customerMap[i.customerId]?.name} · {i.id}
                    </option>
                  ))}
                </select>
              </div>
              <div className="p-5 space-y-2.5 text-[13px]">
                <p className="text-ink-muted">
                  To: <span className="text-ink font-medium">{previewCust?.contactName}</span>{' '}
                  <span className="text-ink-subtle">&lt;{previewCust?.email}&gt;</span>
                </p>
                <p className="font-semibold text-ink">
                  {fillTemplate(activeStep.subject, previewInv, previewCust?.contactName)}
                </p>
                <div className="border-t border-line pt-3 whitespace-pre-line text-ink-secondary leading-relaxed">
                  {fillTemplate(activeStep.body, previewInv, previewCust?.contactName)}
                </div>
              </div>
            </Card>
          </div>
        )}
      </div>

      {/* Safety Guardrails */}
      <Card className="p-5 space-y-4">
        <div>
          <h2 className="text-[15px] font-semibold text-ink">Safety guardrails</h2>
          <p className="text-[12.5px] text-ink-muted">
            Rules ProcWing always obeys across every follow-up sequence.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[
            { key: 'pauseOnReply', label: 'Pause only for payment, dispute, or opt-out replies', desc: 'Acknowledgments like “Noted” do not stop the sequence. Payment claims are checked against the bank; disputes and opt-outs are held for the right action.' },
            { key: 'pauseOnDispute', label: 'Never chase invoices with an open dispute', desc: 'Keeps damaged goods, PO rate, or GRN disputes paused.' },
            { key: 'respectPromises', label: 'Respect promised payment dates', desc: 'Holds reminders until 1 day after committed date.' },
            { key: 'skipWeekends', label: 'Skip weekends and public holidays', desc: `Sends only within ${state.guardrails.sendWindow}.` },
            { key: 'approveBeforeFinalNotice', label: 'Ask me after the third email if still unpaid', desc: 'ProcWing sends all three playbook steps automatically, then routes the open balance to Today for a decision.' },
          ].map((g) => (
            <div key={g.key} className="flex items-start justify-between gap-4 rounded-lg border border-line bg-surface-subtle p-3.5">
              <div>
                <p className="text-[13px] font-medium text-ink">{g.label}</p>
                <p className="text-[12px] text-ink-muted mt-0.5">{g.desc}</p>
              </div>
              <Toggle
                label={g.label}
                checked={Boolean(state.guardrails[g.key])}
                onChange={(val) => updateGuardrails({ [g.key]: val })}
              />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
