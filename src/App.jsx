import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  ContactRound,
  FileText,
  Home,
  Landmark,
  ListTodo,
  Menu,
  MessageSquareText,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { AppStoreProvider, useAppStore } from './store/useAppStore';
import TodayView from './views/TodayView';
import MyQueueView from './views/MyQueueView';
import CustomersView from './views/CustomersView';
import RepliesView from './views/RepliesView';
import PaymentsView from './views/PaymentsView';
import InvoicesView from './views/InvoicesView';
import PlaybookView from './views/PlaybookView';
import MemoryView from './views/MemoryView';
import { AskView, CommandAskModal } from './components/AskAssistant';
import { classNames } from './utils/format';

function ProcWingLogo() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-white">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M4 17L10 7L14 13L20 5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="20" cy="5" r="2" fill="currentColor" />
        </svg>
      </div>
      <div className="leading-none">
        <span className="text-[14.5px] font-semibold tracking-tight text-ink">ProcWing</span>
        <span className="block text-[10.5px] text-ink-muted mt-0.5">AR Agent</span>
      </div>
    </div>
  );
}

function AppShell() {
  const {
    activeView,
    navigate,
    metrics,
    toast,
    commandOpen,
    setCommandOpen,
    resetDemo,
  } = useAppStore();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Global Cmd/Ctrl + K shortcut
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setCommandOpen]);

  const navItems = [
    { id: 'queue', label: 'My queue', icon: ListTodo, badge: metrics.totalNeedsMeera },
    { id: 'customers', label: 'Customers', icon: ContactRound },
    { id: 'today', label: 'Today', icon: Home },
    { id: 'invoices', label: 'Customers & invoices', icon: FileText },
    { id: 'replies', label: 'Replies', icon: MessageSquareText, badge: metrics.repliesNeedingReview },
    { id: 'payments', label: 'Payments', icon: Landmark, badge: metrics.paymentsNeedingAction },
  ];

  const handleNav = (id) => {
    navigate(id);
    setMobileNavOpen(false);
  };

  const renderView = () => {
    switch (activeView) {
      case 'queue':
        return <MyQueueView />;
      case 'customers':
        return <CustomersView />;
      case 'replies':
        return <RepliesView />;
      case 'payments':
        return <PaymentsView />;
      case 'invoices':
        return <InvoicesView />;
      case 'playbook':
        return <PlaybookView />;
      case 'memory':
        return <MemoryView />;
      case 'ask':
        return <AskView />;
      default:
        return <TodayView />;
    }
  };

  const SidebarContent = (
    <div className="flex h-full flex-col bg-surface border-r border-line">
      <div className="flex h-16 items-center justify-between px-4 shrink-0">
        <ProcWingLogo />
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation"
          className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-muted lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Quick Ask pill */}
      <div className="px-3 pb-3">
        <button
          type="button"
          onClick={() => { setCommandOpen(true); setMobileNavOpen(false); }}
          className="flex w-full items-center justify-between rounded-lg border border-line bg-surface-subtle px-3 py-2 text-[12.5px] text-ink-muted hover:border-line-strong hover:text-ink transition-colors"
        >
          <span className="flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-accent" />
            Ask anything…
          </span>
          <kbd className="rounded border border-line bg-surface px-1.5 py-0.5 text-[10px] font-medium text-ink-subtle">
            ⌘K
          </kbd>
        </button>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 space-y-0.5 px-3 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              aria-current={active ? 'page' : undefined}
              className={classNames(
                'flex w-full items-center justify-between rounded-lg px-3 py-2 text-[13.5px] font-medium transition-colors',
                active
                  ? 'bg-accent-soft text-accent'
                  : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink'
              )}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0" strokeWidth={active ? 2 : 1.75} />
                {item.label}
              </span>
              {item.badge > 0 && (
                <span
                  className={classNames(
                    'rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none tabular-nums',
                    active ? 'bg-accent text-white' : 'bg-surface-muted text-ink-secondary'
                  )}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}

        <div className="my-3 border-t border-line" />

        <div className="my-3 border-t border-line" />
        <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">Manage agent</p>
        {[{ id: 'playbook', label: 'Follow-up settings', icon: SlidersHorizontal }, { id: 'memory', label: 'What ProcWing learned', icon: BookOpen }].map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return <button key={item.id} type="button" onClick={() => handleNav(item.id)} aria-current={active ? 'page' : undefined} className={classNames('flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors', active ? 'bg-accent-soft text-accent' : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink')}><Icon className="h-4 w-4 shrink-0" />{item.label}</button>;
        })}
      </nav>

      {/* Footer: User & Reset Demo */}
      <div className="border-t border-line p-3 space-y-2 shrink-0">
        <div className="flex items-center gap-2.5 px-2 py-1.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-muted text-[12px] font-semibold text-ink">
            M
          </div>
          <div className="min-w-0 leading-tight">
            <p className="text-[13px] font-medium text-ink truncate">Meera Nair</p>
            <p className="text-[11px] text-ink-muted truncate">AR Executive</p>
          </div>
        </div>
        <button
          type="button"
          onClick={resetDemo}
          className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-[12px] text-ink-muted hover:bg-surface-subtle hover:text-ink transition-colors"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset demo data
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-[232px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-ink/30 backdrop-blur-[1px]"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-[256px] h-full shadow-xl">{SidebarContent}</aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Header */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-surface px-4 lg:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="rounded-lg p-1.5 text-ink-secondary hover:bg-surface-muted"
            >
              <Menu className="h-5 w-5" />
            </button>
            <ProcWingLogo />
          </div>
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            aria-label="Ask ProcWing"
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-subtle px-2.5 py-1.5 text-[12px] font-medium text-ink"
          >
            <Sparkles className="h-3.5 w-3.5 text-accent" />
            Ask
          </button>
        </header>

        <main className="flex-1 min-w-0">{renderView()}</main>
      </div>

      {/* Global Ask Command Modal */}
      <CommandAskModal open={commandOpen} onClose={() => setCommandOpen(false)} />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-xl border border-line-strong bg-ink px-4 py-2.5 text-[13px] font-medium text-white shadow-lg slide-up"
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppStoreProvider>
      <AppShell />
    </AppStoreProvider>
  );
}
