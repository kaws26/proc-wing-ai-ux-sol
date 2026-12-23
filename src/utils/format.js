export const TODAY = '2026-12-22';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

export function formatINR(amount) {
  const num = Math.round(Number(amount) || 0);
  const abs = Math.abs(num);
  return `${num < 0 ? '-' : ''}₹${inrFormatter.format(abs)}`;
}

export function formatINRCompact(amount) {
  const num = Number(amount) || 0;
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(2).replace(/\.00$/, '')} Cr`;
  if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(1).replace(/\.0$/, '')} L`;
  if (abs >= 1e3) return `${sign}₹${(abs / 1e3).toFixed(0)}k`;
  return `${sign}₹${inrFormatter.format(Math.round(abs))}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${MONTHS[m - 1]}`;
}

export function formatDateFull(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function daysBetween(startIso, endIso = TODAY) {
  const a = new Date(`${startIso}T00:00:00Z`);
  const b = new Date(`${endIso}T00:00:00Z`);
  return Math.round((b - a) / 86400000);
}

export function formatRelativeDay(iso) {
  if (!iso) return '—';
  const diff = daysBetween(TODAY, iso); // positive = future
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff > 1 && diff <= 14) return `In ${diff}d`;
  if (diff < -1 && diff >= -60) return `${Math.abs(diff)}d ago`;
  return formatDate(iso);
}

export function fillTemplate(text, invoice, contactName) {
  if (!text) return '';
  return text
    .replaceAll('{contact_name}', contactName || invoice?.contactName || 'there')
    .replaceAll('{invoice_no}', invoice?.id || 'INV-XXX')
    .replaceAll('{amount_inr}', invoice ? inrFormatter.format(invoice.amount) : '0')
    .replaceAll('{due_date}', invoice ? formatDateFull(invoice.dueDate) : 'due date');
}

export function classNames(...xs) {
  return xs.filter(Boolean).join(' ');
}
