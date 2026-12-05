import { useState, type ReactNode } from 'react';
import {
  Activity,
  FileSearch,
  FlaskConical,
  GitCompare,
  History,
  LayoutDashboard,
  ListFilter,
  Menu,
  RotateCcw,
  X,
} from 'lucide-react';
import type { ScreenId } from '../types/scrn';

interface AppShellProps {
  activeScreen: ScreenId;
  activeCaseId: string;
  onNavigate: (screen: ScreenId, caseId?: string) => void;
  onResetDemo: () => Promise<void>;
  isResetting: boolean;
  children: ReactNode;
}

const NAV_ITEMS: Array<{ id: ScreenId; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'queue', label: 'Case Queue', icon: ListFilter },
  { id: 'case-detail', label: 'Investigation Cases', icon: FileSearch },
  { id: 'typology-lab', label: 'Typology Lab', icon: FlaskConical },
  { id: 'replay', label: 'Replay & Evaluation', icon: GitCompare },
  { id: 'audit', label: 'Audit Trail', icon: History },
  { id: 'simulator', label: 'Demo Simulator', icon: Activity },
];

const SCREEN_TITLES: Record<ScreenId, string> = {
  overview: 'Operations Overview',
  queue: 'Case Queue',
  'case-detail': 'Investigation Case Detail',
  'typology-lab': 'Typology Lab',
  replay: 'Replay & Evaluation',
  audit: 'Audit Trail',
  simulator: 'Demo Simulator',
};

export function AppShell({
  activeScreen,
  activeCaseId,
  onNavigate,
  onResetDemo,
  isResetting,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (id: ScreenId) => {
    setMobileMenuOpen(false);
    if (id === 'case-detail') {
      onNavigate('case-detail', activeCaseId);
    } else {
      onNavigate(id);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Persistent synthetic-data notice */}
      <div
        role="note"
        aria-label="Prototype synthetic data notice"
        className="bg-slate-900 text-slate-100 px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-2 border-b border-slate-800"
      >
        <div className="flex items-center gap-2 font-medium">
          <span className="font-mono text-amber-300 uppercase tracking-wide">SIMULATED DATA · DEMO</span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span>Prototype using synthetic data. No live bank data or payment actions.</span>
        </div>
        <span className="text-slate-400 hidden sm:inline">
          Decision-support workbench only · No enforcement or account holds
        </span>
      </div>

      <div className="flex flex-1 min-h-0">
        {/* Desktop Sidebar */}
        <aside
          aria-label="Primary workbench navigation"
          className="hidden lg:flex lg:w-64 lg:flex-col lg:shrink-0 bg-white border-r border-slate-200"
        >
          <div className="px-5 py-5 border-b border-slate-200">
            <div className="text-base font-bold tracking-tight text-slate-900">
              SCRN Workbench
            </div>
            <p className="mt-1 text-xs text-slate-500 leading-snug">
              Scam-to-Cashout Response Network
            </p>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition-colors text-left whitespace-nowrap ${
                    isActive
                      ? 'bg-blue-50 text-blue-800'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${isActive ? 'text-blue-700' : 'text-slate-400'}`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-slate-200 text-xs text-slate-500 space-y-2">
            <div className="font-medium text-slate-700">Prototype Boundaries</div>
            <p className="leading-relaxed">
              Cross-institution links and telemetry shown here are deterministic synthetic fixtures.
            </p>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-900/40"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <aside
              aria-label="Mobile navigation"
              className="relative w-72 max-w-full bg-white h-full flex flex-col border-r border-slate-200 z-10"
            >
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <span className="text-base font-bold text-slate-900">SCRN Workbench</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-2 rounded-md text-slate-600 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              <nav className="flex-1 px-3 py-4 space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeScreen === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition-colors text-left ${
                        isActive
                          ? 'bg-blue-50 text-blue-800'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </aside>
          </div>
        )}

        {/* Main Viewport */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden p-2 -ml-2 rounded-md text-slate-600 hover:bg-slate-100"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <div className="flex items-center gap-2 text-sm min-w-0">
                <span className="text-slate-500 hidden sm:inline whitespace-nowrap">SCRN</span>
                <span className="text-slate-300 hidden sm:inline" aria-hidden="true">/</span>
                <span className="font-semibold text-slate-900 truncate">
                  {SCREEN_TITLES[activeScreen]}
                </span>
                {activeScreen === 'case-detail' && (
                  <>
                    <span className="text-slate-300" aria-hidden="true">/</span>
                    <span className="font-mono text-xs text-slate-700 whitespace-nowrap">
                      {activeCaseId}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onResetDemo}
                disabled={isResetting}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isResetting ? 'Resetting…' : 'Reset Demo'}</span>
              </button>
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1280px] w-full mx-auto">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
