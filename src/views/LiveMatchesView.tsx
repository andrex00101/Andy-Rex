import React, { useMemo, useState } from 'react';
import { FastForward, LayoutGrid, Maximize2, Pause, Play, RefreshCw, X } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { CapturedPiecesStrip, ChessBoard } from '../components/ChessBoard';
import { getBoardSizeClass } from '../components/chessBoardUtils';
import { GlossaryHint } from '../components/GlossaryHint';
import { predictMatchup } from '../engine/chessEngine';
import { SimulationSpeed } from '../types/chess';

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

export const LiveMatchesView: React.FC = () => {
  const {
    world,
    settings,
    updateSettings,
    livePaused,
    setLivePaused,
    startLiveRoundMatches,
    simulateRound,
    simulationBusy,
    setSelectedGameId,
    setActiveSection,
    dismissLiveMatch,
  } = useUniverse();

  const [viewMode, setViewMode] = useState<'broadcast' | 'multiboard'>('broadcast');
  const [focusedPairingId, setFocusedPairingId] = useState<string | null>(null);
  const [flipped, setFlipped] = useState(false);

  const playerMap = useMemo(() => new Map(world.players.map((p) => [p.id, p])), [world.players]);

  const liveMatches = world.activeLiveMatches;
  const focusedMatch = useMemo(
    () =>
      liveMatches.find((m) => m.pairingId === focusedPairingId) ??
      liveMatches.find((m) => m.status === 'Active') ??
      liveMatches[0] ??
      null,
    [liveMatches, focusedPairingId]
  );

  const activeTournament = world.tournaments.find((t) => t.status === 'In Progress');

  const prediction = useMemo(() => {
    if (!focusedMatch) return null;
    const w = playerMap.get(focusedMatch.whiteId);
    const b = playerMap.get(focusedMatch.blackId);
    if (!w || !b) return null;
    return predictMatchup(
      w,
      b,
      focusedMatch.timeControl.category,
      w.memories[b.id],
      b.memories[w.id]
    );
  }, [focusedMatch, playerMap]);

  const speeds: Array<{ id: SimulationSpeed; label: string }> = [
    { id: 'realtime', label: 'Real-Time' },
    { id: 'fast', label: 'Fast' },
    { id: 'very-fast', label: 'Very Fast' },
  ];

  const boardSizeClass = getBoardSizeClass(settings.boardSize);

  if (liveMatches.length === 0) {
    return (
      <div className="space-y-6">
        <div className="border-b border-neutral-200 dark:border-neutral-800 pb-5">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold">Live Match Broadcast</h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Watch autonomous AI vs AI games in Broadcast or Multi-Board Spectator Room mode
          </p>
        </div>

        <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-10 text-center space-y-4">
          <p className="text-sm text-neutral-600 dark:text-neutral-300">
            No live boards are currently broadcasting.
          </p>
          {activeTournament ? (
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => startLiveRoundMatches(activeTournament.id)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer"
              >
                <Play className="w-4 h-4" />
                Launch {activeTournament.name} Round {activeTournament.currentRound}
              </button>
              <button
                type="button"
                disabled={simulationBusy}
                onClick={() => void simulateRound(activeTournament.id)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-semibold cursor-pointer"
              >
                <FastForward className="w-4 h-4" />
                Instant Sim Round
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setActiveSection('tournaments')}
              className="px-4 py-2 rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer"
            >
              Open Tournaments
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Control Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
        <div>
          <h1 className="font-display text-2xl font-semibold">Live Broadcast & Spectator Room</h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            {liveMatches.filter((m) => m.status === 'Active').length} active AI match(es) running autonomously
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-md border border-neutral-300 dark:border-neutral-700 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('broadcast')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium cursor-pointer ${
                viewMode === 'broadcast'
                  ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900'
                  : 'text-neutral-600 dark:text-neutral-300'
              }`}
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Broadcast
            </button>
            <button
              type="button"
              onClick={() => setViewMode('multiboard')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium cursor-pointer ${
                viewMode === 'multiboard'
                  ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900'
                  : 'text-neutral-600 dark:text-neutral-300'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Multi-Board ({liveMatches.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => setLivePaused(!livePaused)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            {livePaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            {livePaused ? 'Resume' : 'Pause'}
          </button>

          <div className="flex items-center rounded-md border border-neutral-300 dark:border-neutral-700 p-0.5">
            {speeds.map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => updateSettings({ simulationSpeed: sp.id })}
                className={`px-2.5 py-1.5 rounded text-xs font-medium cursor-pointer ${
                  settings.simulationSpeed === sp.id
                    ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900'
                    : 'text-neutral-600 dark:text-neutral-300'
                }`}
              >
                {sp.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            aria-label="Flip board orientation"
            className="p-2 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {viewMode === 'multiboard' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
          {liveMatches.map((m) => {
            const w = playerMap.get(m.whiteId);
            const b = playerMap.get(m.blackId);
            const lastUci = m.moves[m.moves.length - 1]?.uci;
            return (
              <div
                key={m.pairingId}
                className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-neutral-500 truncate">
                    Board {m.boardNumber} · {m.tournamentName}
                    {m.status === 'Paused' && (
                      <span className="ml-1.5 text-amber-600 dark:text-amber-400">(Paused)</span>
                    )}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setFocusedPairingId(m.pairingId);
                        setViewMode('broadcast');
                      }}
                      className="underline font-medium text-neutral-900 dark:text-[#C9A24E] cursor-pointer"
                    >
                      Focus
                    </button>
                    <button
                      type="button"
                      onClick={() => dismissLiveMatch(m.pairingId)}
                      aria-label={`Close Board ${m.boardNumber}`}
                      className="p-1 rounded text-neutral-400 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Black strip */}
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold truncate">
                    {b?.flag} {b?.name} ({b?.ratings.classical})
                  </span>
                  <span className="font-mono-tabular px-2 py-0.5 rounded bg-neutral-900 text-white">
                    {formatClock(m.blackClockMs)}
                  </span>
                </div>

                <ChessBoard
                  fen={m.fen}
                  boardTheme={settings.boardTheme}
                  customLight={settings.customBoardLight}
                  customDark={settings.customBoardDark}
                  pieceSet={settings.pieceSet}
                  showCoordinates={settings.showCoordinates}
                  highlightLastMove={settings.highlightLastMove}
                  lastMoveUci={lastUci}
                  evalCp={m.evalCp}
                  showEvalBar
                  compact
                  boardLabel={`Board ${m.boardNumber}: ${w?.name ?? 'White'} vs ${b?.name ?? 'Black'}`}
                />

                {/* White strip */}
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold truncate">
                    {w?.flag} {w?.name} ({w?.ratings.classical})
                  </span>
                  <span className="font-mono-tabular px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100">
                    {formatClock(m.whiteClockMs)}
                  </span>
                </div>

                <div className="text-[11px] text-neutral-500 truncate">
                  {m.status === 'Finished'
                    ? m.result === '*'
                      ? `Stopped: * (${m.termination} — Excluded)`
                      : `Final: ${m.result} (${m.termination})`
                    : m.thinkingNote}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        focusedMatch && (() => {
          const w = playerMap.get(focusedMatch.whiteId);
          const b = playerMap.get(focusedMatch.blackId);
          const lastUci = focusedMatch.moves[focusedMatch.moves.length - 1]?.uci;
          const autoFlip =
            settings.autoFlipBoard && focusedMatch.thinkingSide === 'b' ? !flipped : flipped;

          const topPlayer = autoFlip ? w : b;
          const topSide: 'w' | 'b' = autoFlip ? 'w' : 'b';
          const topClock = autoFlip ? focusedMatch.whiteClockMs : focusedMatch.blackClockMs;

          const botPlayer = autoFlip ? b : w;
          const botSide: 'w' | 'b' = autoFlip ? 'b' : 'w';
          const botClock = autoFlip ? focusedMatch.blackClockMs : focusedMatch.whiteClockMs;

          return (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Board Column */}
              <div className="lg:col-span-7 flex flex-col items-center">
                <div className={`w-full ${boardSizeClass} space-y-2.5`}>
                  {/* Top Player Bar */}
                  <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C]">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                        {topPlayer?.flag} {topPlayer?.name} · {topPlayer?.ratings.classical}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[11px] text-neutral-500">{topPlayer?.style}</span>
                        <CapturedPiecesStrip
                          fen={focusedMatch.fen}
                          side={topSide}
                          pieceSet={settings.pieceSet}
                        />
                      </div>
                    </div>
                    <div
                      className={`px-3 py-1.5 rounded font-mono-tabular text-sm font-semibold shrink-0 ${
                        focusedMatch.thinkingSide === topSide && focusedMatch.status === 'Active'
                          ? 'bg-neutral-900 dark:bg-[#C9A24E] text-white dark:text-[#111315]'
                          : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300'
                      }`}
                    >
                      {formatClock(topClock)}
                    </div>
                  </div>

                  <ChessBoard
                    fen={focusedMatch.fen}
                    boardTheme={settings.boardTheme}
                    customLight={settings.customBoardLight}
                    customDark={settings.customBoardDark}
                    pieceSet={settings.pieceSet}
                    showCoordinates={settings.showCoordinates}
                    highlightLastMove={settings.highlightLastMove}
                    lastMoveUci={lastUci}
                    flipped={autoFlip}
                    evalCp={focusedMatch.evalCp}
                    showEvalBar
                    boardLabel={`${w?.name ?? 'White'} versus ${b?.name ?? 'Black'}, ${focusedMatch.tournamentName}`}
                    liveAnnouncement={(() => {
                      const lastMove = focusedMatch.moves[focusedMatch.moves.length - 1];
                      if (focusedMatch.status === 'Finished') {
                        return `Game finished: ${focusedMatch.result} by ${focusedMatch.termination}.`;
                      }
                      if (!lastMove) return 'Game ready to begin.';
                      const fullMove = Math.ceil(focusedMatch.moves.length / 2);
                      const mover = focusedMatch.moves.length % 2 === 1 ? 'White' : 'Black';
                      const nextTurn = focusedMatch.thinkingSide === 'w' ? 'White' : 'Black';
                      return `Move ${fullMove}, ${mover} played ${lastMove.san}. ${nextTurn} to move.`;
                    })()}
                  />

                  {/* Bottom Player Bar */}
                  <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C]">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                        {botPlayer?.flag} {botPlayer?.name} · {botPlayer?.ratings.classical}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[11px] text-neutral-500">{botPlayer?.style}</span>
                        <CapturedPiecesStrip
                          fen={focusedMatch.fen}
                          side={botSide}
                          pieceSet={settings.pieceSet}
                        />
                      </div>
                    </div>
                    <div
                      className={`px-3 py-1.5 rounded font-mono-tabular text-sm font-semibold shrink-0 ${
                        focusedMatch.thinkingSide === botSide && focusedMatch.status === 'Active'
                          ? 'bg-neutral-900 dark:bg-[#C9A24E] text-white dark:text-[#111315]'
                          : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300'
                      }`}
                    >
                      {formatClock(botClock)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Telemetry, Commentary, Prediction Centre & Move List */}
              <div className="lg:col-span-5 space-y-4">
                {liveMatches.length > 1 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {liveMatches.map((m) => (
                      <button
                        key={m.pairingId}
                        type="button"
                        onClick={() => setFocusedPairingId(m.pairingId)}
                        className={`px-3 py-1.5 rounded text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                          focusedMatch.pairingId === m.pairingId
                            ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900'
                            : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                        }`}
                      >
                        Board {m.boardNumber}
                      </button>
                    ))}
                  </div>
                )}

                <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
                    <span>
                      {focusedMatch.tournamentName} · Round {focusedMatch.roundNumber} · {focusedMatch.timeControl.label}
                      {focusedMatch.status === 'Paused' ? ' · Paused' : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => dismissLiveMatch(focusedMatch.pairingId)}
                      className="inline-flex items-center gap-1 text-neutral-500 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Close Board</span>
                    </button>
                  </div>
                  <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                    {focusedMatch.openingEco} · {focusedMatch.openingName}
                  </div>
                  <div className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                    {focusedMatch.status === 'Finished' ? (
                      <span className="font-semibold text-amber-600 dark:text-amber-400">
                        {focusedMatch.result === '*'
                          ? `Halted at ${focusedMatch.termination} (*) — excluded from official standings & ratings.`
                          : `Result: ${focusedMatch.result} by ${focusedMatch.termination}.`}{' '}
                        {focusedMatch.gameId && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedGameId(focusedMatch.gameId!);
                              setActiveSection('archives');
                            }}
                            className="underline ml-1 cursor-pointer"
                          >
                            Analyze in Archive
                          </button>
                        )}
                      </span>
                    ) : (
                      focusedMatch.thinkingNote
                    )}
                  </div>
                </div>

                {/* Pre-Match Prediction */}
                {prediction && (
                  <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-2.5">
                    <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-1.5">
                      <span>Pre-Match Prediction (Elo &amp; Prep Estimate)</span>
                      <GlossaryHint termKey="expected-score" />
                    </div>
                    <div className="flex h-2.5 rounded-full overflow-hidden bg-neutral-200 dark:bg-neutral-800">
                      <div className="bg-neutral-100 border-r border-neutral-400" style={{ width: `${prediction.whiteWinPct}%` }} />
                      <div className="bg-neutral-400" style={{ width: `${prediction.drawPct}%` }} />
                      <div className="bg-neutral-900" style={{ width: `${prediction.blackWinPct}%` }} />
                    </div>
                    <div className="flex justify-between text-[11px] font-mono-tabular text-neutral-600 dark:text-neutral-300">
                      <span>White {prediction.whiteWinPct}%</span>
                      <span>Draw {prediction.drawPct}%</span>
                      <span>Black {prediction.blackWinPct}%</span>
                    </div>
                    <div className="text-xs text-neutral-500">{prediction.favoredReason}</div>
                    <div className="text-[11px] text-neutral-500">
                      Pre-match forecast only; live engine play determines outcome independently.
                    </div>
                  </div>
                )}

                {/* Algebraic Move List */}
                <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5">
                  <h3 className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-3">
                    Algebraic Move Log ({Math.ceil(focusedMatch.moves.length / 2)} moves)
                  </h3>
                  <div className="max-h-64 overflow-y-auto grid grid-cols-2 gap-x-4 gap-y-1 text-xs font-mono-tabular">
                    {Array.from({ length: Math.ceil(focusedMatch.moves.length / 2) }, (_, idx) => {
                      const wMv = focusedMatch.moves[idx * 2];
                      const bMv = focusedMatch.moves[idx * 2 + 1];
                      return (
                        <React.Fragment key={idx}>
                          <div className="flex items-center gap-2 py-0.5">
                            <span className="text-neutral-400 w-6">{idx + 1}.</span>
                            <span className="font-medium text-neutral-900 dark:text-neutral-100">
                              {wMv?.san}
                            </span>
                          </div>
                          <div className="py-0.5 text-neutral-700 dark:text-neutral-300">
                            {bMv?.san ?? ''}
                          </div>
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          );
        })()
      )}
    </div>
  );
};
