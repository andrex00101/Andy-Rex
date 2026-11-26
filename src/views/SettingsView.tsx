import React, { useState } from 'react';
import { Compass, Download, RefreshCw, RotateCcw, Save, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { BOARD_THEMES, ChessBoard, ChessPieceSvg, PIECE_SET_LABELS } from '../components/ChessBoard';
import { getBoardSizeClass } from '../components/chessBoardUtils';
import { GlossaryHint } from '../components/GlossaryHint';
import { PWAInstallButton, usePWAInstall } from '../components/PWAControls';
import { BoardThemeId, PieceSetId, RatingSystemType, SimulationSpeed } from '../types/chess';

interface SettingsViewProps {
  onOpenTour?: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ onOpenTour }) => {
  const {
    world,
    settings,
    updateSettings,
    saveSlots,
    switchWorldSlot,
    createNewWorld,
    deleteWorldSlot,
    exportWorldJson,
    importWorldJson,
    resetCurrentWorld,
    showToast,
    lastSaveStatus,
  } = useUniverse();

  const [newWorldName, setNewWorldName] = useState('');
  const [importError, setImportError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const { swControlled, offlineReady, needRefresh, applyUpdate } = usePWAInstall();
  const osReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const handleDownloadBackup = () => {
    const json = exportWorldJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${world.name.toLowerCase().replace(/\s+/g, '-')}-season-${world.season}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported complete offline universe backup.');
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const res = await importWorldJson(text);
      if (!res.ok) {
        setImportError(res.error ?? 'Failed to import save file.');
      } else {
        setImportError('');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold">
            Settings, Board Customisation & Offline Saves
          </h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Configure board aesthetics, audio, engine simulation intensity, accessibility, and IndexedDB save worlds
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenTour && (
            <button
              type="button"
              onClick={onOpenTour}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5 text-[#C9A24E]" />
              Reopen Commissioner Guide
            </button>
          )}
          <PWAInstallButton />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Appearance & Board Customisation */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-4">
            <h2 className="text-base font-semibold border-b border-neutral-200 dark:border-neutral-800 pb-3">
              Interface & Chessboard Appearance
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <label className="space-y-1">
                <span className="font-medium">Color Theme</span>
                <select
                  value={settings.theme}
                  onChange={(e) =>
                    updateSettings({ theme: e.target.value as 'light' | 'dark' | 'system' })
                  }
                  className="w-full px-3 py-2 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900"
                >
                  <option value="dark">Dark Luxury</option>
                  <option value="light">Light Editorial</option>
                  <option value="system">System Default</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-medium">Board Theme</span>
                <select
                  value={settings.boardTheme}
                  onChange={(e) => updateSettings({ boardTheme: e.target.value as BoardThemeId })}
                  className="w-full px-3 py-2 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900"
                >
                  {Object.entries(BOARD_THEMES).map(([id, t]) => (
                    <option key={id} value={id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-medium">Piece Set</span>
                <select
                  value={settings.pieceSet}
                  onChange={(e) => updateSettings({ pieceSet: e.target.value as PieceSetId })}
                  className="w-full px-3 py-2 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900"
                >
                  {Object.entries(PIECE_SET_LABELS).map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-medium">Board Size</span>
                <select
                  value={settings.boardSize}
                  onChange={(e) =>
                    updateSettings({ boardSize: e.target.value as 'compact' | 'standard' | 'large' })
                  }
                  className="w-full px-3 py-2 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900"
                >
                  <option value="compact">Compact</option>
                  <option value="standard">Standard</option>
                  <option value="large">Large</option>
                </select>
              </label>
            </div>

            {settings.boardTheme === 'custom' && (
              <div className="grid grid-cols-2 gap-4 text-xs">
                <label className="space-y-1">
                  <span className="font-medium">Light Square</span>
                  <input
                    type="color"
                    value={settings.customBoardLight}
                    onChange={(e) => updateSettings({ customBoardLight: e.target.value })}
                    className="w-full h-9 rounded border border-neutral-300 dark:border-neutral-700 cursor-pointer"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-medium">Dark Square</span>
                  <input
                    type="color"
                    value={settings.customBoardDark}
                    onChange={(e) => updateSettings({ customBoardDark: e.target.value })}
                    className="w-full h-9 rounded border border-neutral-300 dark:border-neutral-700 cursor-pointer"
                  />
                </label>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs pt-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.showCoordinates}
                  onChange={(e) => updateSettings({ showCoordinates: e.target.checked })}
                />
                <span>Coordinates</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.highlightLastMove}
                  onChange={(e) => updateSettings({ highlightLastMove: e.target.checked })}
                />
                <span>Last-Move Highlight</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.autoFlipBoard}
                  onChange={(e) => updateSettings({ autoFlipBoard: e.target.checked })}
                />
                <span>Auto-Flip Board</span>
              </label>
            </div>

            {/* Visual Piece Set Comparison Strip */}
            <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
              <div className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                Visual Piece Set Comparison (Click any set to apply)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(Object.entries(PIECE_SET_LABELS) as Array<[PieceSetId, string]>).map(([id, label]) => {
                  const selected = settings.pieceSet === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => updateSettings({ pieceSet: id })}
                      className={`p-2 rounded-md border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-neutral-900 dark:border-[#C9A24E] bg-neutral-100 dark:bg-neutral-800/70'
                          : 'border-neutral-200 dark:border-neutral-800 hover:border-neutral-400'
                      }`}
                    >
                      <div className="flex items-center justify-center gap-1 h-8 rounded bg-[#EADBC8] dark:bg-[#4B5057] mb-1.5">
                        <div className="w-6 h-6">
                          <ChessPieceSvg type="q" color="w" pieceSet={id} />
                        </div>
                        <div className="w-6 h-6">
                          <ChessPieceSvg type="n" color="b" pieceSet={id} />
                        </div>
                        <div className="w-6 h-6">
                          <ChessPieceSvg type="p" color="w" pieceSet={id} />
                        </div>
                      </div>
                      <div className="text-[11px] font-medium leading-tight">{label}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Simulation, Engine & Accessibility */}
          <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-4">
            <div className="border-b border-neutral-200 dark:border-neutral-800 pb-3 space-y-1">
              <h2 className="text-base font-semibold">
                Engine Performance, Rating System & Accessibility
              </h2>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Built-in local alpha-beta engine searches depth 1–6 within per-tier node and thinking budgets for fast 100% offline play (strength tiers represent relative local search calibration rather than supercomputer NNUE play).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <label className="space-y-1">
                <span className="font-medium">Simulation Speed</span>
                <select
                  value={settings.simulationSpeed}
                  onChange={(e) => updateSettings({ simulationSpeed: e.target.value as SimulationSpeed })}
                  className="w-full px-3 py-2 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900"
                >
                  <option value="realtime">Real-Time</option>
                  <option value="fast">Fast</option>
                  <option value="very-fast">Very Fast</option>
                  <option value="instant">Instant Batch</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-medium">Performance / Battery Mode</span>
                <select
                  value={settings.performanceMode}
                  onChange={(e) =>
                    updateSettings({
                      performanceMode: e.target.value as 'balanced' | 'high-depth' | 'battery-saver',
                    })
                  }
                  className="w-full px-3 py-2 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900"
                >
                  <option value="balanced">Balanced</option>
                  <option value="high-depth">High Search Depth</option>
                  <option value="battery-saver">Battery Saver</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-medium inline-flex items-center gap-1">
                  Rating Calculation System
                  <GlossaryHint termKey="elo-glicko" />
                </span>
                <select
                  value={settings.ratingSystem}
                  onChange={(e) => updateSettings({ ratingSystem: e.target.value as RatingSystemType })}
                  className="w-full px-3 py-2 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900"
                >
                  <option value="Elo">Standard FIDE-Style Elo</option>
                  <option value="Glicko-2">Glicko-2 (RD & Volatility)</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-medium">Max Concurrent Live Boards: {settings.maxConcurrentGames}</span>
                <input
                  type="range"
                  min={1}
                  max={8}
                  value={settings.maxConcurrentGames}
                  onChange={(e) => updateSettings({ maxConcurrentGames: Number(e.target.value) })}
                  className="w-full"
                />
              </label>

              <label className="space-y-1">
                <span className="font-medium">AI Thinking Budget: {settings.aiThinkingTimeMs}ms</span>
                <input
                  type="range"
                  min={120}
                  max={1000}
                  step={40}
                  value={settings.aiThinkingTimeMs}
                  onChange={(e) => updateSettings({ aiThinkingTimeMs: Number(e.target.value) })}
                  className="w-full"
                />
              </label>

              <label className="space-y-1">
                <span className="font-medium">Text Size</span>
                <select
                  value={settings.textSize}
                  onChange={(e) => updateSettings({ textSize: e.target.value as 'sm' | 'md' | 'lg' })}
                  className="w-full px-3 py-2 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900"
                >
                  <option value="sm">Compact</option>
                  <option value="md">Standard</option>
                  <option value="lg">Large</option>
                </select>
              </label>

              <label className="space-y-1 sm:col-span-2">
                <span className="font-medium">250-Ply System Safety Limit Policy</span>
                <select
                  value={settings.safetyCapPolicy}
                  onChange={(e) =>
                    updateSettings({ safetyCapPolicy: e.target.value as 'exclude' | 'adjudicate' })
                  }
                  className="w-full px-3 py-2 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900"
                >
                  <option value="exclude">
                    Exclude Unfinished Safety-Capped Games (*) from Official Stats & Ratings
                  </option>
                  <option value="adjudicate">
                    Adjudicate by Engine Evaluation at 250-Ply Limit (±1.50 Threshold)
                  </option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-2 items-center">
              <label className="space-y-1">
                <span className="font-medium">
                  Motion &amp; Transitions{osReducedMotion ? ' (OS Reduced Motion Active)' : ''}
                </span>
                <select
                  value={settings.animationQuality}
                  onChange={(e) =>
                    updateSettings({
                      animationQuality: e.target.value as 'full' | 'reduced' | 'none',
                    })
                  }
                  className="w-full px-3 py-2 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900"
                >
                  <option value="full">Full Animations</option>
                  <option value="reduced">Reduced Animations</option>
                  <option value="none">Motion Off</option>
                </select>
              </label>

              <div className="flex flex-wrap gap-4 pt-3 sm:pt-5">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.highContrast}
                    onChange={(e) => updateSettings({ highContrast: e.target.checked })}
                  />
                  <span>High Contrast</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(settings.notificationsEnabled)}
                    onChange={(e) => updateSettings({ notificationsEnabled: e.target.checked })}
                  />
                  <span>Quiet Round Notices (Off by Default)</span>
                </label>
              </div>
            </div>
          </div>

          {/* Offline Audio Settings */}
          <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-4">
            <h2 className="text-base font-semibold border-b border-neutral-200 dark:border-neutral-800 pb-3">
              Offline Sound Effects & Ambient Music
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <label className="space-y-1">
                <span className="font-medium">Master Volume ({Math.round(settings.masterVolume * 100)}%)</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.masterVolume}
                  onChange={(e) => updateSettings({ masterVolume: Number(e.target.value) })}
                  className="w-full"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium">SFX Volume ({Math.round(settings.sfxVolume * 100)}%)</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.sfxVolume}
                  onChange={(e) => updateSettings({ sfxVolume: Number(e.target.value) })}
                  className="w-full"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium">Music Volume ({Math.round(settings.musicVolume * 100)}%)</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.musicVolume}
                  onChange={(e) => updateSettings({ musicVolume: Number(e.target.value) })}
                  className="w-full"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-4 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(settings.quietMode)}
                  onChange={(e) => updateSettings({ quietMode: e.target.checked })}
                />
                <span>Quiet Mode (Silence All Audio &amp; Ambient Loops)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.muted}
                  onChange={(e) => updateSettings({ muted: e.target.checked })}
                />
                <span>Mute All Audio</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.musicEnabled}
                  onChange={(e) => updateSettings({ musicEnabled: e.target.checked })}
                />
                <span>Ambient Tournament Music</span>
              </label>
            </div>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
              All board clicks, captures, and ambient tones are synthesized locally via the browser Web Audio API—zero audio file downloads required.
            </p>
          </div>
        </div>

        {/* Live Board Preview & Save Management */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">Live Board &amp; Piece Preview</h2>
              <span className="text-[11px] text-neutral-500 capitalize">
                Size: {settings.boardSize}
              </span>
            </div>
            <div className={`w-full ${getBoardSizeClass(settings.boardSize)} mx-auto`}>
              <ChessBoard
                fen="r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3"
                boardTheme={settings.boardTheme}
                customLight={settings.customBoardLight}
                customDark={settings.customBoardDark}
                pieceSet={settings.pieceSet}
                showCoordinates={settings.showCoordinates}
                highlightLastMove={settings.highlightLastMove}
                lastMoveUci="f1c4"
                boardLabel="Settings chessboard appearance preview"
              />
            </div>
          </div>

          {/* Offline PWA & Service Worker Readiness */}
          <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-2.5">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#C9A24E]" />
                Offline PWA &amp; Service Worker
              </h2>
              <span
                className={`px-2 py-0.5 rounded font-mono-tabular text-[11px] ${
                  swControlled || offlineReady
                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                    : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                }`}
              >
                {swControlled ? 'SW Active' : offlineReady ? 'Offline Ready' : 'Standard Browser'}
              </span>
            </div>
            <p className="text-neutral-600 dark:text-neutral-300 leading-relaxed">
              {swControlled || offlineReady
                ? 'All app assets, fonts, icons, and chess engine workers are cached locally for airplane-mode play.'
                : 'Local IndexedDB saves work immediately. Load once in production preview to activate the offline Service Worker cache.'}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {needRefresh && (
                <button
                  type="button"
                  onClick={() => void applyUpdate()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-amber-500 text-neutral-950 font-semibold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Update App Ready
                </button>
              )}
              <PWAInstallButton compact />
            </div>
          </div>

          <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
              <h2 className="text-base font-semibold flex items-center gap-2">
                <Save className="w-4 h-4 text-[#C9A24E]" />
                Save Worlds & JSON Backup
              </h2>
              <span
                className={`text-[11px] font-mono-tabular px-2 py-0.5 rounded ${
                  !lastSaveStatus.ok
                    ? 'bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300'
                    : lastSaveStatus.backend === 'localstorage'
                    ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                    : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                }`}
              >
                {!lastSaveStatus.ok
                  ? 'Save Error'
                  : lastSaveStatus.backend === 'localstorage'
                  ? 'localStorage Fallback'
                  : 'IndexedDB Ready'}
              </span>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newWorldName}
                onChange={(e) => setNewWorldName(e.target.value)}
                placeholder="New universe name..."
                className="flex-1 px-3 py-2 rounded border border-neutral-300 dark:border-neutral-700 bg-transparent text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  void createNewWorld(newWorldName || `Universe ${saveSlots.length + 1}`);
                  setNewWorldName('');
                }}
                className="px-3 py-2 rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer shrink-0"
              >
                Create World
              </button>
            </div>

            <div className="space-y-2 max-h-44 overflow-y-auto text-xs">
              {saveSlots.map((slot) => (
                <div
                  key={slot.id}
                  className={`p-3 rounded border flex items-center justify-between gap-2 ${
                    slot.id === world.id
                      ? 'border-neutral-900 dark:border-[#C9A24E]'
                      : 'border-neutral-200 dark:border-neutral-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => void switchWorldSlot(slot.id)}
                    className="text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <div className="font-semibold truncate">{slot.name}</div>
                    <div className="text-neutral-500 font-mono-tabular">
                      S{slot.season} · {slot.playersCount}P · {slot.gamesCount}G
                    </div>
                  </button>
                  {saveSlots.length > 1 && slot.id !== world.id && (
                    <button
                      type="button"
                      onClick={() => void deleteWorldSlot(slot.id)}
                      aria-label={`Delete ${slot.name}`}
                      className="p-1.5 text-red-500 hover:bg-red-500/10 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-neutral-300 dark:border-neutral-700 text-xs font-medium cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export JSON
              </button>

              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-neutral-300 dark:border-neutral-700 text-xs font-medium cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Import JSON
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileImport}
                  className="hidden"
                />
              </label>

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-red-400 text-red-600 dark:text-red-400 text-xs font-medium cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset World
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    void resetCurrentWorld();
                    setConfirmReset(false);
                  }}
                  className="px-3 py-2 rounded bg-red-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Confirm Reset
                </button>
              )}
            </div>
            {importError && <p className="text-xs text-red-500">{importError}</p>}
          </div>
        </div>
      </div>
    </div>
  );
};
