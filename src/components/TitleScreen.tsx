import React, { useEffect, useState } from 'react';
import { ArrowRight, Compass, Crown, Eye, Globe, Shield, Sliders, Trophy } from 'lucide-react';
import { SaveSlotSummary } from '../storage/db';
import { PWAInstallButton } from './PWAControls';
import { RatingSystemType } from '../types/chess';

interface TitleScreenProps {
  worldName: string;
  season: number;
  playersCount: number;
  gamesCount: number;
  saveSlots: SaveSlotSummary[];
  onWatchExhibition: () => void;
  onEnterGuided: () => void;
  onSelectSlot: (worldId: string) => void;
  onCreateCustomUniverse: (input: {
    name: string;
    seed: number;
    ratingSystem: RatingSystemType;
    spectatorOnlyMode: boolean;
  }) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  worldName,
  season,
  playersCount,
  gamesCount,
  saveSlots,
  onWatchExhibition,
  onEnterGuided,
  onSelectSlot,
  onCreateCustomUniverse,
}) => {
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState(`Grandmaster Circuit ${saveSlots.length + 1}`);
  const [customSeed, setCustomSeed] = useState(() => 2026 + saveSlots.length * 17);
  const [ratingSystem, setRatingSystem] = useState<RatingSystemType>('Elo');
  const [spectatorAuto, setSpectatorAuto] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showCustomForm) return;
      if (e.key === 'Enter' || e.key === ' ') {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'SELECT' || tag === 'LABEL') return;
        e.preventDefault();
        onEnterGuided();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onEnterGuided, showCustomForm]);

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateCustomUniverse({
      name: customName.trim() || `Grandmaster Circuit ${saveSlots.length + 1}`,
      seed: Number.isFinite(customSeed) ? Math.floor(customSeed) : 2026,
      ratingSystem,
      spectatorOnlyMode: spectatorAuto,
    });
  };

  return (
    <div className="min-h-screen bg-[#0D0F11] text-[#F2F2EE] flex flex-col justify-between px-6 py-8 md:px-14 md:py-12 relative overflow-hidden">
      {/* Subtle geometric board motif background */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            'linear-gradient(45deg, #ffffff 25%, transparent 25%), linear-gradient(-45deg, #ffffff 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ffffff 75%), linear-gradient(-45deg, transparent 75%, #ffffff 75%)',
          backgroundSize: '64px 64px',
          backgroundPosition: '0 0, 0 32px, 32px -32px, -32px 0',
        }}
      />

      <header className="relative z-10 flex items-center justify-between gap-4 max-w-6xl w-full mx-auto">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-md bg-[#F5F5F0] text-[#111315] flex items-center justify-center">
            <Crown className="w-5 h-5" />
          </div>
          <span className="font-display text-lg font-semibold tracking-tight whitespace-nowrap">
            Grandmaster Circuit
          </span>
        </div>
        <PWAInstallButton compact />
      </header>

      <main className="relative z-10 max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center my-auto py-8">
        <div className="lg:col-span-7 space-y-6">
          <div className="text-xs font-medium tracking-wider text-[#C9A24E] uppercase">
            Offline Autonomous AI Chess Federation
          </div>
          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.08] text-balance">
            Direct a Living Chess Universe.
          </h1>
          <p className="text-base sm:text-lg text-neutral-300 max-w-2xl leading-relaxed">
            Act as Tournament Commissioner over distinct AI personalities.
            Organize championships, build clubs with autonomous AI coaches, watch real
            engine-played games, and chronicle rivalries across generations—100% offline.
          </p>

          {/* Three Commissioner Start Choices */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              data-start="true"
              onClick={onEnterGuided}
              className="inline-flex items-center gap-2.5 px-5 py-3.5 rounded-md bg-[#F5F5F0] text-[#111315] text-sm font-semibold hover:bg-[#C9A24E] hover:text-[#111315] transition-colors cursor-pointer"
            >
              <Compass className="w-4 h-4" />
              <span>Start Guided World ({worldName})</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onWatchExhibition}
              className="inline-flex items-center gap-2 px-4 py-3.5 rounded-md border border-[#C9A24E]/60 text-[#F5F5F0] text-sm font-medium hover:bg-[#C9A24E]/15 transition-colors cursor-pointer"
            >
              <Eye className="w-4 h-4 text-[#C9A24E]" />
              <span>Watch Ready-Made Exhibition</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCustomForm((v) => !v)}
              aria-expanded={showCustomForm}
              className="inline-flex items-center gap-2 px-4 py-3.5 rounded-md border border-neutral-700 text-neutral-200 text-sm font-medium hover:bg-neutral-800/80 transition-colors cursor-pointer"
            >
              <Sliders className="w-4 h-4" />
              <span>Customize New World</span>
            </button>
          </div>

          {showCustomForm && (
            <form
              onSubmit={handleCustomSubmit}
              className="rounded-lg border border-neutral-800 bg-[#15181C] p-5 space-y-4 max-w-xl"
            >
              <div className="text-sm font-semibold text-neutral-100">
                Create Custom Offline Chess Universe
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-neutral-300 font-medium">Universe Name</span>
                  <input
                    type="text"
                    required
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    className="w-full px-3 py-2 rounded border border-neutral-700 bg-[#111315] text-neutral-100 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-neutral-300 font-medium">Deterministic Seed</span>
                  <input
                    type="number"
                    value={customSeed}
                    onChange={(e) => setCustomSeed(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded border border-neutral-700 bg-[#111315] text-neutral-100 text-sm font-mono-tabular"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-neutral-300 font-medium">Default Rating System</span>
                  <select
                    value={ratingSystem}
                    onChange={(e) => setRatingSystem(e.target.value as RatingSystemType)}
                    className="w-full px-3 py-2 rounded border border-neutral-700 bg-[#111315] text-neutral-100 text-sm"
                  >
                    <option value="Elo">Standard FIDE Elo</option>
                    <option value="Glicko-2">Glicko-2 (RD &amp; Volatility)</option>
                  </select>
                </label>
              </div>
              <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={spectatorAuto}
                  onChange={(e) => setSpectatorAuto(e.target.checked)}
                />
                <span>Enable Spectator Auto-Evolve Mode on Entry</span>
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCustomForm(false)}
                  className="px-3.5 py-2 rounded border border-neutral-700 text-xs text-neutral-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-[#C9A24E] text-[#111315] text-xs font-semibold cursor-pointer"
                >
                  Launch Custom World
                </button>
              </div>
            </form>
          )}

          <div className="pt-4 grid grid-cols-3 gap-6 max-w-lg border-t border-neutral-800">
            <div>
              <div className="text-2xl font-mono-tabular font-semibold text-white">Season {season}</div>
              <div className="text-xs text-neutral-400 mt-0.5">Active Calendar</div>
            </div>
            <div>
              <div className="text-2xl font-mono-tabular font-semibold text-white">{playersCount}</div>
              <div className="text-xs text-neutral-400 mt-0.5">AI Competitors</div>
            </div>
            <div>
              <div className="text-2xl font-mono-tabular font-semibold text-white">{gamesCount}</div>
              <div className="text-xs text-neutral-400 mt-0.5">Archived Games</div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-lg border border-neutral-800 bg-[#15181C] p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
              <h2 className="text-sm font-semibold text-neutral-100">Saved Universes</h2>
              <span className="text-xs text-neutral-400 font-mono-tabular">{saveSlots.length} Local</span>
            </div>

            <div className="space-y-2.5 max-h-60 overflow-y-auto">
              {saveSlots.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => onSelectSlot(slot.id)}
                  className="w-full text-left p-3.5 rounded-md border border-neutral-800 bg-[#111315] hover:border-[#C9A24E]/60 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-neutral-100 truncate">{slot.name}</div>
                    <div className="text-xs text-neutral-400 mt-0.5 font-mono-tabular">
                      Season {slot.season} · {slot.playersCount} Players · {slot.gamesCount} Games
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-neutral-400 shrink-0" />
                </button>
              ))}
            </div>

            <div className="pt-3 border-t border-neutral-800 grid grid-cols-3 gap-3 text-xs text-neutral-400">
              <div className="flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-[#C9A24E] shrink-0" />
                <span>8 Formats</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-[#C9A24E] shrink-0" />
                <span>Adaptive AI</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[#C9A24E] shrink-0" />
                <span>100% Offline</span>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-neutral-500 border-t border-neutral-800/80 pt-4">
        <span>Enter or Space to Launch · IndexedDB Auto-Persistence Enabled</span>
        <span>Commissioner Mode · Zero Human Piece Control</span>
      </footer>
    </div>
  );
};
