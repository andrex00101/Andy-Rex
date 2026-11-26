import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, Square } from 'chess.js';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Pause,
  Play,
  Search,
  SkipBack,
  SkipForward,
  Upload,
  X,
} from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { CapturedPiecesStrip, ChessBoard } from '../components/ChessBoard';
import { getBoardSizeClass } from '../components/chessBoardUtils';
import { engineWorkerClient } from '../engine/workerClient';
import { parseImportedPgn } from '../engine/arbiter';

export const ArchivesView: React.FC = () => {
  const {
    world,
    settings,
    selectedGameId,
    setSelectedGameId,
    importPgnGame,
    showToast,
  } = useUniverse();

  const [playerFilter, setPlayerFilter] = useState('');
  const [resultFilter, setResultFilter] = useState<'ALL' | '1-0' | '0-1' | '1/2-1/2' | '*'>('ALL');
  const [tcFilter, setTcFilter] = useState<string>('ALL');
  const [openingFilter, setOpeningFilter] = useState('');
  const [plyIndex, setPlyIndex] = useState(0);
  const [autoPlaying, setAutoPlaying] = useState(false);
  const [playbackMs, setPlaybackMs] = useState(700);
  const [selectedSq, setSelectedSq] = useState<Square | null>(null);
  const [analyzedEval, setAnalyzedEval] = useState<number | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [pgnInput, setPgnInput] = useState('');
  const [pgnError, setPgnError] = useState('');
  const [whiteMapping, setWhiteMapping] = useState<string>('auto');
  const [blackMapping, setBlackMapping] = useState<string>('auto');
  const [includeImportInOfficialStats, setIncludeImportInOfficialStats] = useState(false);
  const importTriggerRef = useRef<HTMLButtonElement | null>(null);
  const importModalRef = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    if (!showImportModal) return;
    const focusTimer = window.setTimeout(() => {
      importModalRef.current?.querySelector<HTMLElement>('textarea')?.focus();
    }, 10);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowImportModal(false);
        importTriggerRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showImportModal]);

  const playerMap = useMemo(() => new Map(world.players.map((p) => [p.id, p])), [world.players]);

  const parsedPgnPreview = useMemo(() => {
    if (!pgnInput.trim()) return null;
    return parseImportedPgn(pgnInput);
  }, [pgnInput]);

  const autoWhiteMatch = useMemo(() => {
    if (!parsedPgnPreview?.valid) return null;
    const w = parsedPgnPreview.headers.White?.trim().toLowerCase();
    return w ? world.players.find((p) => p.name.toLowerCase() === w) ?? null : null;
  }, [parsedPgnPreview, world.players]);

  const autoBlackMatch = useMemo(() => {
    if (!parsedPgnPreview?.valid) return null;
    const b = parsedPgnPreview.headers.Black?.trim().toLowerCase();
    return b ? world.players.find((p) => p.name.toLowerCase() === b) ?? null : null;
  }, [parsedPgnPreview, world.players]);

  const effectiveWhiteId =
    whiteMapping === 'auto' ? (autoWhiteMatch?.id ?? 'external') : whiteMapping;
  const effectiveBlackId =
    blackMapping === 'auto' ? (autoBlackMatch?.id ?? 'external') : blackMapping;

  const filteredGames = useMemo(() => {
    const pq = playerFilter.trim().toLowerCase();
    const oq = openingFilter.trim().toLowerCase();
    return [...world.games]
      .reverse()
      .filter((g) => {
        if (resultFilter !== 'ALL' && g.result !== resultFilter) return false;
        if (tcFilter !== 'ALL' && g.timeControl.category !== tcFilter) return false;
        if (oq && !g.openingName.toLowerCase().includes(oq) && !g.eco.toLowerCase().includes(oq)) {
          return false;
        }
        if (pq) {
          const wName = (g.whiteName ?? playerMap.get(g.whiteId)?.name ?? '').toLowerCase();
          const bName = (g.blackName ?? playerMap.get(g.blackId)?.name ?? '').toLowerCase();
          const tName = g.tournamentName.toLowerCase();
          if (!wName.includes(pq) && !bName.includes(pq) && !tName.includes(pq)) return false;
        }
        return true;
      });
  }, [world.games, playerFilter, resultFilter, tcFilter, openingFilter, playerMap]);

  const activeGame = useMemo(
    () => world.games.find((g) => g.id === selectedGameId) ?? filteredGames[0] ?? null,
    [world.games, selectedGameId, filteredGames]
  );

  useEffect(() => {
    setPlyIndex(activeGame ? activeGame.moves.length : 0);
    setAutoPlaying(false);
    setSelectedSq(null);
    setAnalyzedEval(null);
  }, [activeGame?.id]);

  useEffect(() => {
    if (!autoPlaying || !activeGame) return;
    const timer = window.setInterval(() => {
      setPlyIndex((cur) => {
        if (cur >= activeGame.moves.length) {
          setAutoPlaying(false);
          return cur;
        }
        return cur + 1;
      });
    }, playbackMs);
    return () => window.clearInterval(timer);
  }, [autoPlaying, activeGame, playbackMs]);

  const currentFen = useMemo(() => {
    if (!activeGame) return new Chess().fen();
    if (plyIndex <= 0) return activeGame.initialFen || new Chess().fen();
    return activeGame.moves[Math.min(plyIndex, activeGame.moves.length) - 1]?.fenAfter ?? activeGame.finalFen;
  }, [activeGame, plyIndex]);

  const currentMove = activeGame && plyIndex > 0 ? activeGame.moves[plyIndex - 1] : null;
  const displayEval = analyzedEval ?? currentMove?.evalCp ?? 0;

  const handleAnalyzePosition = async () => {
    const cp = await engineWorkerClient.evaluateFenAsync(currentFen, 4);
    setAnalyzedEval(cp);
    showToast(`Local engine analysis: ${cp >= 0 ? '+' : ''}${(cp / 100).toFixed(2)}`);
  };

  const handleCopyFen = () => {
    void navigator.clipboard?.writeText(currentFen);
    showToast('FEN copied to clipboard.');
  };

  const handleDownloadPgn = () => {
    if (!activeGame) return;
    const blob = new Blob([activeGame.pgn], { type: 'application/x-chess-pgn' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeGame.id}.pgn`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = importPgnGame(pgnInput, {
      whitePlayerId: effectiveWhiteId,
      blackPlayerId: effectiveBlackId,
      includeInOfficialStats:
        includeImportInOfficialStats &&
        effectiveWhiteId !== 'external' &&
        effectiveBlackId !== 'external',
    });
    if (!res.ok) {
      setPgnError(res.error ?? 'Invalid PGN');
      return;
    }
    setPgnError('');
    setPgnInput('');
    setWhiteMapping('auto');
    setBlackMapping('auto');
    setIncludeImportInOfficialStats(false);
    setShowImportModal(false);
  };

  const handlePgnFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPgnInput(reader.result);
        setPgnError('');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold">Game Archives & Replay</h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Search verified games, replay move-by-move, inspect evaluations, and export or import PGNs
          </p>
        </div>
        <button
          ref={importTriggerRef}
          type="button"
          onClick={() => setShowImportModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer shrink-0"
        >
          <Upload className="w-3.5 h-3.5" />
          Import PGN
        </button>
      </div>

      {showImportModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pgn-import-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowImportModal(false);
              importTriggerRef.current?.focus();
            }
          }}
        >
          <form
            ref={importModalRef}
            onSubmit={handleImportSubmit}
            className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-6 space-y-3 shadow-2xl"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div id="pgn-import-modal-title" className="text-sm font-semibold">
                Import PGN into Archive
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-neutral-300 dark:border-neutral-700 text-xs cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-800">
                  <Upload className="w-3 h-3" />
                  <span>Load .pgn file</span>
                  <input
                    type="file"
                    accept=".pgn,.txt,application/x-chess-pgn"
                    onChange={handlePgnFileUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  aria-label="Close PGN import dialog"
                  onClick={() => {
                    setShowImportModal(false);
                    importTriggerRef.current?.focus();
                  }}
                  className="p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

          {pgnError && <div className="text-xs text-red-500">{pgnError}</div>}

          <textarea
            rows={5}
            value={pgnInput}
            onChange={(e) => {
              setPgnInput(e.target.value);
              setPgnError('');
            }}
            placeholder='[Event "Imported Match"]\n[White "Viktor Kovalev"]\n[Black "Ananya Deshmukh"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 1-0'
            className="w-full p-3 rounded border border-neutral-300 dark:border-neutral-700 bg-transparent text-xs font-mono-tabular"
            required
          />

          {parsedPgnPreview && !parsedPgnPreview.valid && (
            <div className="text-xs text-red-600 dark:text-red-400">
              {parsedPgnPreview.error}
            </div>
          )}

          {parsedPgnPreview?.valid && (
            <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/50 p-3.5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">
                  Parsed: {parsedPgnPreview.sanMoves.length} half-moves · Result {parsedPgnPreview.result} ({parsedPgnPreview.termination})
                </span>
                {parsedPgnPreview.isCustomFen && (
                  <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-medium">
                    Custom Starting FEN
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-medium block">
                    White Header: {parsedPgnPreview.headers.White ?? 'Unknown'}
                  </span>
                  <select
                    value={whiteMapping}
                    onChange={(e) => setWhiteMapping(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900"
                  >
                    <option value="auto">
                      {autoWhiteMatch
                        ? `Auto-match: ${autoWhiteMatch.name}`
                        : `External Guest (${parsedPgnPreview.headers.White ?? 'White'})`}
                    </option>
                    <option value="external">
                      Keep as External Player ({parsedPgnPreview.headers.White ?? 'White'})
                    </option>
                    {world.players.map((p) => (
                      <option key={p.id} value={p.id}>
                        Link to {p.name} ({p.ratings.classical})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-medium block">
                    Black Header: {parsedPgnPreview.headers.Black ?? 'Unknown'}
                  </span>
                  <select
                    value={blackMapping}
                    onChange={(e) => setBlackMapping(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900"
                  >
                    <option value="auto">
                      {autoBlackMatch
                        ? `Auto-match: ${autoBlackMatch.name}`
                        : `External Guest (${parsedPgnPreview.headers.Black ?? 'Black'})`}
                    </option>
                    <option value="external">
                      Keep as External Player ({parsedPgnPreview.headers.Black ?? 'Black'})
                    </option>
                    {world.players.map((p) => (
                      <option key={p.id} value={p.id}>
                        Link to {p.name} ({p.ratings.classical})
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={effectiveWhiteId === 'external' || effectiveBlackId === 'external'}
                  checked={
                    includeImportInOfficialStats &&
                    effectiveWhiteId !== 'external' &&
                    effectiveBlackId !== 'external'
                  }
                  onChange={(e) => setIncludeImportInOfficialStats(e.target.checked)}
                />
                <span className="text-neutral-600 dark:text-neutral-300">
                  Count in Official Roster Career & H2H Stats (only when both players map to roster AI)
                </span>
              </label>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowImportModal(false);
                importTriggerRef.current?.focus();
              }}
              className="px-3 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 text-xs cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer"
            >
              Import Game
            </button>
          </div>
          </form>
        </div>
      )}

      {/* Search & Filter Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            type="search"
            aria-label="Filter games by player or tournament"
            value={playerFilter}
            onChange={(e) => setPlayerFilter(e.target.value)}
            placeholder="Player or tournament..."
            className="w-full pl-8 pr-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#15181C] text-xs"
          />
        </div>
        <input
          type="search"
          aria-label="Filter games by opening or ECO"
          value={openingFilter}
          onChange={(e) => setOpeningFilter(e.target.value)}
          placeholder="Opening or ECO (e.g. Sicilian)..."
          className="px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#15181C] text-xs"
        />
        <select
          aria-label="Filter by result"
          value={resultFilter}
          onChange={(e) => setResultFilter(e.target.value as typeof resultFilter)}
          className="px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#15181C] text-xs"
        >
          <option value="ALL">All Results</option>
          <option value="1-0">White Wins (1-0)</option>
          <option value="0-1">Black Wins (0-1)</option>
          <option value="1/2-1/2">Draws (1/2-1/2)</option>
          <option value="*">System Safety Limit (* — Excluded)</option>
        </select>
        <select
          aria-label="Filter by time control"
          value={tcFilter}
          onChange={(e) => setTcFilter(e.target.value)}
          className="px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#15181C] text-xs"
        >
          <option value="ALL">All Time Controls</option>
          <option value="Classical">Classical</option>
          <option value="Rapid">Rapid</option>
          <option value="Blitz">Blitz</option>
          <option value="Bullet">Bullet</option>
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Game List */}
        <div className="lg:col-span-4 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] divide-y divide-neutral-200 dark:divide-neutral-800 max-h-[650px] overflow-y-auto">
          {filteredGames.length === 0 ? (
            <div className="p-6 text-center text-xs text-neutral-500">
              No archived games found. Simulate a tournament round to build the database.
            </div>
          ) : (
            filteredGames.map((g) => {
              const w = playerMap.get(g.whiteId);
              const b = playerMap.get(g.blackId);
              const wLabel = g.whiteName ?? w?.name ?? 'White';
              const bLabel = g.blackName ?? b?.name ?? 'Black';
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedGameId(g.id)}
                  className={`w-full text-left p-3.5 transition-colors cursor-pointer ${
                    activeGame?.id === g.id
                      ? 'bg-neutral-100 dark:bg-neutral-800/80'
                      : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                    <span className="truncate">
                      {wLabel} vs {bLabel}
                    </span>
                    <span className="font-mono-tabular shrink-0">{g.result}</span>
                  </div>
                  <div className="text-[11px] text-neutral-500 mt-0.5 truncate">
                    {g.metadataUnknown?.season ? 'Imported' : `S${g.season}`} · {g.tournamentName} · {g.eco} {g.openingName}
                    {g.excludedFromOfficialStats && ' · Excluded'}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Replay & Analysis Board */}
        <div className="lg:col-span-8">
          {!activeGame ? (
            <div className="p-8 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] text-center text-sm text-neutral-500">
              Select a completed game to inspect move-by-move replay and local engine analysis.
            </div>
          ) : (() => {
            const w = playerMap.get(activeGame.whiteId);
            const b = playerMap.get(activeGame.blackId);
            const wLabel = activeGame.whiteName ?? w?.name ?? 'White';
            const bLabel = activeGame.blackName ?? b?.name ?? 'Black';
            return (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <div className="xl:col-span-7 space-y-2.5 flex flex-col items-center">
                  <div className={`w-full ${getBoardSizeClass(settings.boardSize)} space-y-2.5`}>
                    <div className="flex items-center justify-between text-xs p-2.5 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C]">
                      <span className="font-semibold">
                        {b?.flag ?? '🌐'} {bLabel} ({activeGame.metadataUnknown?.elo ? 'Unrated' : activeGame.blackRatingBefore})
                      </span>
                      <CapturedPiecesStrip fen={currentFen} side="b" pieceSet={settings.pieceSet} />
                    </div>

                    <ChessBoard
                      fen={currentFen}
                      boardTheme={settings.boardTheme}
                      customLight={settings.customBoardLight}
                      customDark={settings.customBoardDark}
                      pieceSet={settings.pieceSet}
                      showCoordinates={settings.showCoordinates}
                      highlightLastMove={settings.highlightLastMove}
                      lastMoveUci={currentMove?.uci}
                      showLegalMovesFor={selectedSq}
                      onSquareClick={(sq) => setSelectedSq((prev) => (prev === sq ? null : sq))}
                      evalCp={displayEval}
                      showEvalBar
                      boardLabel={`Archive replay: ${wLabel} versus ${bLabel}`}
                      liveAnnouncement={
                        currentMove
                          ? `Ply ${plyIndex}: ${currentMove.san}`
                          : 'Starting board position'
                      }
                    />

                    <div className="flex items-center justify-between text-xs p-2.5 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C]">
                      <span className="font-semibold">
                        {w?.flag ?? '🌐'} {wLabel} ({activeGame.metadataUnknown?.elo ? 'Unrated' : activeGame.whiteRatingBefore})
                      </span>
                      <CapturedPiecesStrip fen={currentFen} side="w" pieceSet={settings.pieceSet} />
                    </div>

                  {/* Replay Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C]">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setAutoPlaying(false);
                          setPlyIndex(0);
                        }}
                        aria-label="Start of game"
                        className="p-2 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        <SkipBack className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAutoPlaying(false);
                          setPlyIndex((p) => Math.max(0, p - 1));
                        }}
                        aria-label="Previous move"
                        className="p-2 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (plyIndex >= activeGame.moves.length) setPlyIndex(0);
                          setAutoPlaying((a) => !a);
                        }}
                        aria-label={autoPlaying ? 'Pause replay' : 'Play replay'}
                        className="p-2 rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 cursor-pointer"
                      >
                        {autoPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAutoPlaying(false);
                          setPlyIndex((p) => Math.min(activeGame.moves.length, p + 1));
                        }}
                        aria-label="Next move"
                        className="p-2 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAutoPlaying(false);
                          setPlyIndex(activeGame.moves.length);
                        }}
                        aria-label="End of game"
                        className="p-2 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        <SkipForward className="w-4 h-4" />
                      </button>
                    </div>

                    <select
                      aria-label="Replay speed"
                      value={playbackMs}
                      onChange={(e) => setPlaybackMs(Number(e.target.value))}
                      className="px-2 py-1 rounded border border-neutral-300 dark:border-neutral-700 bg-transparent text-xs"
                    >
                      <option value={1200}>0.5x</option>
                      <option value={700}>1x</option>
                      <option value={320}>2x</option>
                    </select>
                  </div>
                  </div>
                </div>

                {/* Analysis & PGN Move Panel */}
                <div className="xl:col-span-5 space-y-4">
                  <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-4 space-y-2.5 text-xs">
                    <div className="font-semibold text-sm flex flex-wrap items-center gap-2">
                      <span>
                        {activeGame.result} · {activeGame.termination}
                      </span>
                      {(activeGame.excludedFromOfficialStats || activeGame.result === '*') && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                          Excluded from Official Stats
                        </span>
                      )}
                      {activeGame.adjudicatedFromSafetyCap && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300">
                          Adjudicated at Safety Limit
                        </span>
                      )}
                    </div>
                    <div className="text-neutral-500">
                      {activeGame.tournamentName} · Round {activeGame.roundNumber} · {activeGame.eco} {activeGame.openingName}
                    </div>
                    <div className="font-mono-tabular text-neutral-700 dark:text-neutral-300">
                      Rating Deltas: White {activeGame.whiteRatingDelta >= 0 ? `+${activeGame.whiteRatingDelta}` : activeGame.whiteRatingDelta} · Black{' '}
                      {activeGame.blackRatingDelta >= 0 ? `+${activeGame.blackRatingDelta}` : activeGame.blackRatingDelta}
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void handleAnalyzePosition()}
                        className="px-3 py-1.5 rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 font-semibold cursor-pointer"
                      >
                        Analyze Position
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyFen}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        Copy FEN
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadPgn}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        PGN
                      </button>
                    </div>
                  </div>

                  {/* Clickable Move List */}
                  <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-4">
                    <div className="text-xs font-semibold mb-2">
                      Moves (Click any ply to jump · Click square to inspect)
                    </div>
                    <div className="max-h-72 overflow-y-auto grid grid-cols-2 gap-x-2 gap-y-1 text-xs font-mono-tabular">
                      {Array.from({ length: Math.ceil(activeGame.moves.length / 2) }, (_, idx) => {
                        const wMv = activeGame.moves[idx * 2];
                        const bMv = activeGame.moves[idx * 2 + 1];
                        return (
                          <React.Fragment key={idx}>
                            <button
                              type="button"
                              onClick={() => {
                                setAutoPlaying(false);
                                setPlyIndex(wMv.ply);
                              }}
                              className={`text-left px-1.5 py-0.5 rounded cursor-pointer ${
                                plyIndex === wMv.ply
                                  ? 'bg-neutral-900 dark:bg-[#C9A24E] text-white dark:text-[#111315] font-semibold'
                                  : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'
                              }`}
                            >
                              {idx + 1}. {wMv.san} {wMv.isBlunder ? '??' : ''}
                            </button>
                            {bMv ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setAutoPlaying(false);
                                  setPlyIndex(bMv.ply);
                                }}
                                className={`text-left px-1.5 py-0.5 rounded cursor-pointer ${
                                  plyIndex === bMv.ply
                                    ? 'bg-neutral-900 dark:bg-[#C9A24E] text-white dark:text-[#111315] font-semibold'
                                    : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'
                                }`}
                              >
                                {bMv.san} {bMv.isBlunder ? '??' : ''}
                              </button>
                            ) : (
                              <div />
                            )}
                          </React.Fragment>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};
