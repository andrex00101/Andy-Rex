import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Archive,
  Award,
  BarChart3,
  Crown,
  Dumbbell,
  Globe,
  HelpCircle,
  Menu,
  Play,
  Settings,
  Shield,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { NavSection, UniverseProvider, useUniverse } from './context/UniverseContext';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { HelpGlossaryModal } from './components/HelpGlossaryModal';
import { TitleScreen } from './components/TitleScreen';
import { DashboardView } from './views/DashboardView';
import { RankingsView } from './views/RankingsView';
import { PlayersView } from './views/PlayersView';
import { TeamsView } from './views/TeamsView';
import { TournamentsView } from './views/TournamentsView';
import { LiveMatchesView } from './views/LiveMatchesView';
import { RivalriesView } from './views/RivalriesView';
import { CareersAndRecordsView } from './views/CareersAndRecordsView';
import { ArchivesView } from './views/ArchivesView';
import { TrainingView } from './views/TrainingView';
import { ChessWorldView } from './views/ChessWorldView';
import { SettingsView } from './views/SettingsView';

interface NavItem {
  id: NavSection;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: BarChart3 },
  { id: 'rankings', label: 'World Rankings', shortLabel: 'Rankings', icon: Crown },
  { id: 'players', label: 'Players', shortLabel: 'Players', icon: Users },
  { id: 'teams', label: 'AI Teams', shortLabel: 'Teams', icon: Shield },
  { id: 'tournaments', label: 'Tournaments', shortLabel: 'Events', icon: Trophy },
  { id: 'live', label: 'Live Matches', shortLabel: 'Live', icon: Activity },
  { id: 'rivalries', label: 'Rivalries', shortLabel: 'Rivals', icon: Swords },
  { id: 'careers', label: 'Career Histories', shortLabel: 'Careers', icon: Award },
  { id: 'archives', label: 'Game Archives', shortLabel: 'Archives', icon: Archive },
  { id: 'training', label: 'Training & Development', shortLabel: 'Training', icon: Dumbbell },
  { id: 'world', label: 'Chess World', shortLabel: 'World', icon: Globe },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

const MOBILE_PRIMARY_IDS: NavSection[] = ['dashboard', 'tournaments', 'live', 'rankings'];

const CommissionerWorkspace: React.FC = () => {
  const {
    ready,
    world,
    settings,
    saveSlots,
    activeSection,
    setActiveSection,
    simulationBusy,
    simulationPaused,
    simulationStatusText,
    togglePauseBatchSimulation,
    cancelBatchSimulation,
    toastMessage,
    updateSettings,
    switchWorldSlot,
    createCustomWorld,
    startLiveRoundMatches,
    simulateRound,
    advanceSeason,
    selectedTournamentId,
    lastSaveStatus,
  } = useUniverse();

  const [showTitle, setShowTitle] = useState(() => {
    if (typeof window === 'undefined') return true;
    const params = new URLSearchParams(window.location.search);
    return !params.has('autostart');
  });
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [helpModalOpen, setHelpModalOpen] = useState(false);
  const [helpInitialTab, setHelpInitialTab] = useState<'tour' | 'glossary'>('tour');

  const mobileMenuBtnRef = useRef<HTMLButtonElement | null>(null);
  const mobileDrawerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    document.body.dataset.state = showTitle ? 'title' : 'playing';
  }, [showTitle]);

  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const focusTimer = window.setTimeout(() => {
      mobileDrawerRef.current?.querySelector<HTMLElement>('[data-close-drawer="true"]')?.focus();
    }, 10);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMobileDrawerOpen(false);
        mobileMenuBtnRef.current?.focus();
        return;
      }
      if (e.key === 'Tab' && mobileDrawerRef.current) {
        const focusables = mobileDrawerRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input, select, [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileDrawerOpen]);

  if (!ready) {
    return (
      <div className="min-h-screen bg-[#0D0F11] text-[#F2F2EE] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 rounded-md bg-[#F5F5F0] text-[#111315] flex items-center justify-center mx-auto">
            <Crown className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-neutral-300">
            Restoring Local Chess Universe from IndexedDB...
          </p>
        </div>
      </div>
    );
  }

  if (showTitle) {
    return (
      <>
        <TitleScreen
          worldName={world.name}
          season={world.season}
          playersCount={world.players.length}
          gamesCount={world.games.length}
          saveSlots={saveSlots}
          onWatchExhibition={() => {
            setShowTitle(false);
            const activeTourToWatch = world.tournaments.find((t) => t.status === 'In Progress');
            if (world.activeLiveMatches.length > 0) {
              setActiveSection('live');
            } else if (activeTourToWatch) {
              startLiveRoundMatches(activeTourToWatch.id);
            } else {
              setActiveSection('live');
            }
          }}
          onEnterGuided={() => {
            setShowTitle(false);
            setActiveSection('dashboard');
            if (!settings.onboardingCompleted) {
              setHelpInitialTab('tour');
              setHelpModalOpen(true);
            }
          }}
          onSelectSlot={async (id) => {
            await switchWorldSlot(id);
            setShowTitle(false);
          }}
          onCreateCustomUniverse={async (customInput) => {
            await createCustomWorld(customInput);
            setShowTitle(false);
            setActiveSection('dashboard');
          }}
        />
        <OfflineIndicator />
      </>
    );
  }

  const activeLiveCount = world.activeLiveMatches.filter((m) => m.status === 'Active').length;
  const activeNav = NAV_ITEMS.find((item) => item.id === activeSection) ?? NAV_ITEMS[0];
  const activeTour =
    world.tournaments.find((t) => t.id === selectedTournamentId && t.status === 'In Progress') ??
    world.tournaments.find((t) => t.status === 'In Progress');

  const handleSelectNav = (id: NavSection) => {
    setActiveSection(id);
    setMobileDrawerOpen(false);
  };

  const renderActiveView = () => {
    switch (activeSection) {
      case 'dashboard':
        return <DashboardView />;
      case 'rankings':
        return <RankingsView />;
      case 'players':
        return <PlayersView />;
      case 'teams':
        return <TeamsView />;
      case 'tournaments':
        return <TournamentsView />;
      case 'live':
        return <LiveMatchesView />;
      case 'rivalries':
        return <RivalriesView />;
      case 'careers':
        return <CareersAndRecordsView />;
      case 'archives':
        return <ArchivesView />;
      case 'training':
        return <TrainingView />;
      case 'world':
        return <ChessWorldView />;
      case 'settings':
        return (
          <SettingsView
            onOpenTour={() => {
              setHelpInitialTab('tour');
              setHelpModalOpen(true);
            }}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f6f3] dark:bg-[#0d0f11] text-[#111315] dark:text-[#f2f2ee] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#111315] sticky top-0 h-screen">
        <div className="h-14 px-5 flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800">
          <button
            type="button"
            onClick={() => setShowTitle(true)}
            className="flex items-center gap-2.5 text-left hover:opacity-80 transition-opacity cursor-pointer"
          >
            <div className="w-7 h-7 rounded bg-[#111315] dark:bg-[#F5F5F0] text-white dark:text-[#111315] flex items-center justify-center shrink-0">
              <Crown className="w-4 h-4" />
            </div>
            <span className="font-display font-semibold text-base tracking-tight whitespace-nowrap">
              GM Circuit
            </span>
          </button>
          <span className="text-xs font-mono-tabular text-neutral-500">S{world.season}</span>
        </div>

        <nav aria-label="Primary sections" className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === activeSection;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-md text-sm transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-neutral-900 text-white dark:bg-[#f2f2ee] dark:text-[#111315] font-semibold'
                    : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800/70 font-medium'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'live' && activeLiveCount > 0 && (
                  <span
                    className={`text-xs font-mono-tabular ${
                      isActive ? 'text-[#C9A24E] dark:text-neutral-700' : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {activeLiveCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2 text-xs text-neutral-500">
          <div className="px-2 flex items-center justify-between">
            <span className="truncate">{world.name}</span>
            <span className="font-mono-tabular">{world.games.length}g</span>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* 3-Zone Top Bar */}
        <header className="sticky top-0 z-30 h-14 bg-white/95 dark:bg-[#111315]/95 backdrop-blur border-b border-neutral-200 dark:border-neutral-800 px-4 md:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              ref={mobileMenuBtnRef}
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-md text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display text-base md:text-lg font-semibold tracking-tight truncate">
              {activeNav.label}
            </h1>
          </div>

          <div className="hidden md:block text-xs text-neutral-500 dark:text-neutral-400 truncate font-mono-tabular">
            {world.name} · Season {world.season} · {world.players.filter((p) => !p.retired).length} Active AI
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setHelpInitialTab('tour');
                setHelpModalOpen(true);
              }}
              aria-label="Open Commissioner Guide and Glossary"
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-md border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => updateSettings({ muted: !settings.muted })}
              aria-label={settings.muted ? 'Unmute sound effects' : 'Mute sound effects'}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-md border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            >
              {settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <PWAInstallButton compact />

            {activeTour ? (
              <button
                type="button"
                disabled={simulationBusy}
                onClick={() => void simulateRound(activeTour.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-neutral-900 dark:bg-[#C9A24E] text-white dark:text-[#111315] text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity whitespace-nowrap cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Simulate Round</span>
                <span className="sm:hidden">Sim Rd</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={simulationBusy}
                onClick={() => void advanceSeason()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-neutral-900 dark:bg-[#C9A24E] text-white dark:text-[#111315] text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity whitespace-nowrap cursor-pointer"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>Next Season</span>
              </button>
            )}
          </div>
        </header>

        {/* Save Failure Alert Banner */}
        {!lastSaveStatus.ok && (
          <div
            role="alert"
            className="bg-red-50 dark:bg-red-950/60 border-b border-red-300 dark:border-red-800 px-4 md:px-6 py-2.5 text-xs font-medium text-red-900 dark:text-red-200 flex flex-wrap items-center justify-between gap-2"
          >
            <span>
              Save warning: Local storage could not save recent changes ({lastSaveStatus.error ?? 'quota or storage unavailable'}). Export a JSON backup before closing this tab.
            </span>
            <button
              type="button"
              onClick={() => setActiveSection('settings')}
              className="underline font-semibold cursor-pointer shrink-0"
            >
              Open Backup Settings
            </button>
          </div>
        )}

        {/* Active Simulation Progress Banner */}
        {simulationBusy && (
          <div
            role="status"
            aria-live="polite"
            className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-900 px-4 md:px-6 py-2 text-xs font-medium text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2"
          >
            <span>{simulationStatusText || 'Running local AI engine simulation...'}</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={togglePauseBatchSimulation}
                className="px-2.5 py-1 rounded border border-amber-400 dark:border-amber-700 bg-white/70 dark:bg-black/30 hover:opacity-90 cursor-pointer"
              >
                {simulationPaused ? 'Resume Batch' : 'Pause'}
              </button>
              <button
                type="button"
                onClick={cancelBatchSimulation}
                className="px-2.5 py-1 rounded border border-red-400 dark:border-red-700 text-red-700 dark:text-red-300 bg-white/70 dark:bg-black/30 hover:opacity-90 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Active Section Body */}
        <main className="flex-1 p-4 md:p-6 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {renderActiveView()}
        </main>
      </div>

      {/* Mobile Bottom Thumb-Zone Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#111315]/95 backdrop-blur border-t border-neutral-200 dark:border-neutral-800 grid grid-cols-5 h-16 px-1"
      >
        {MOBILE_PRIMARY_IDS.map((id) => {
          const item = NAV_ITEMS.find((n) => n.id === id)!;
          const Icon = item.icon;
          const isActive = activeSection === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectNav(id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] cursor-pointer ${
                isActive
                  ? 'text-neutral-900 dark:text-[#C9A24E] font-semibold'
                  : 'text-neutral-500 dark:text-neutral-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] text-neutral-500 dark:text-neutral-400 cursor-pointer"
        >
          <Menu className="w-4 h-4" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile Full Navigation Drawer */}
      {mobileDrawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => {
              setMobileDrawerOpen(false);
              mobileMenuBtnRef.current?.focus();
            }}
          />
          <div
            ref={mobileDrawerRef}
            className="relative z-10 w-72 max-w-[85vw] bg-white dark:bg-[#111315] h-full flex flex-col border-r border-neutral-200 dark:border-neutral-800"
          >
            <div className="h-14 px-4 flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => {
                  setMobileDrawerOpen(false);
                  setShowTitle(true);
                }}
                className="flex items-center gap-2 font-display font-semibold text-base"
              >
                <Crown className="w-4 h-4 text-[#C9A24E]" />
                <span>GM Circuit</span>
              </button>
              <button
                type="button"
                data-close-drawer="true"
                onClick={() => {
                  setMobileDrawerOpen(false);
                  mobileMenuBtnRef.current?.focus();
                }}
                aria-label="Close navigation menu"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = item.id === activeSection;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    className={`w-full min-h-[44px] flex items-center justify-between px-3 rounded-md text-sm ${
                      isActive
                        ? 'bg-neutral-900 text-white dark:bg-[#f2f2ee] dark:text-[#111315] font-semibold'
                        : 'text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'live' && activeLiveCount > 0 && (
                      <span className="text-xs font-mono-tabular">{activeLiveCount}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <HelpGlossaryModal
        open={helpModalOpen}
        initialTab={helpInitialTab}
        onNavigate={(sec) => setActiveSection(sec)}
        onClose={(markCompleted) => {
          setHelpModalOpen(false);
          if (markCompleted && !settings.onboardingCompleted) {
            updateSettings({ onboardingCompleted: true });
          }
        }}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 z-40 rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 px-4 py-2.5 text-xs font-medium shadow-lg border border-neutral-700 dark:border-neutral-300">
          {toastMessage}
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
};

export default function App() {
  return (
    <UniverseProvider>
      <CommissionerWorkspace />
    </UniverseProvider>
  );
}
