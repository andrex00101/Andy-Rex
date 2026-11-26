import React, { useMemo, useState } from 'react';
import { Calendar, Globe, Newspaper, Sparkles } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { GlossaryHint } from '../components/GlossaryHint';

export const ChessWorldView: React.FC = () => {
  const {
    world,
    advanceSeason,
    addChessLegends,
    simulationBusy,
    setSelectedPlayerId,
    setSelectedGameId,
    setActiveSection,
  } = useUniverse();

  const [confirmAdvance, setConfirmAdvance] = useState(false);
  const inProgressCount = useMemo(
    () => world.tournaments.filter((t) => t.status === 'In Progress').length,
    [world.tournaments]
  );

  const divisions = useMemo(() => {
    const active = world.players
      .filter((p) => !p.retired)
      .sort((a, b) => b.ratings.classical - a.ratings.classical);
    return {
      premier: active.slice(0, 8),
      division2: active.slice(8, 16),
      challengers: active.slice(16),
    };
  }, [world.players]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold">
            Chess World, Divisions & Press Chronicle
          </h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Season {world.season} · Manage federation divisions, promotion/relegation, legends mode, and press coverage
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={addChessLegends}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C9A24E]" />
            Add Chess Legends (Fictional)
          </button>
          {confirmAdvance ? (
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                disabled={simulationBusy}
                onClick={() => {
                  setConfirmAdvance(false);
                  void advanceSeason();
                }}
                className="px-3.5 py-2 rounded-md bg-amber-600 text-white text-xs font-semibold cursor-pointer"
              >
                Confirm Advance ({inProgressCount} In Progress)
              </button>
              <button
                type="button"
                onClick={() => setConfirmAdvance(false)}
                className="px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={simulationBusy}
              onClick={() => {
                if (inProgressCount > 0) setConfirmAdvance(true);
                else void advanceSeason();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5" />
              Advance to Season {world.season + 1}
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-neutral-500">
        <span className="inline-flex items-center gap-1.5 font-medium text-neutral-700 dark:text-neutral-300">
          <span>Federation Divisions &amp; Promotion Rules</span>
          <GlossaryHint termKey="divisions" />
        </span>
      </div>

      {/* Divisions & Promotion / Relegation */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {[
          { title: 'Premier World Division (Top 8)', list: divisions.premier, note: 'Qualifies for World Masters' },
          { title: 'Division II Grand League (9–16)', list: divisions.division2, note: 'Top 2 promote · Bottom 2 relegate' },
          { title: 'Challengers Circuit (17+)', list: divisions.challengers, note: 'Open promotion qualification' },
        ].map((div) => (
          <div
            key={div.title}
            className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-3"
          >
            <div>
              <h2 className="text-sm font-semibold flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-[#C9A24E]" />
                {div.title}
              </h2>
              <div className="text-[11px] text-neutral-500 mt-0.5">{div.note}</div>
            </div>
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800 text-xs">
              {div.list.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedPlayerId(p.id);
                    setActiveSection('players');
                  }}
                  className="w-full text-left py-2 flex items-center justify-between gap-2 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 px-1.5 -mx-1.5 rounded cursor-pointer"
                >
                  <span className="truncate">
                    {i + 1}. {p.flag} {p.name}
                  </span>
                  <span className="font-mono-tabular font-semibold shrink-0">{p.ratings.classical}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* Press & Media Chronicle */}
      <section className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-4">
        <h2 className="text-base font-semibold flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
          <Newspaper className="w-4 h-4 text-[#C9A24E]" />
          Federation Press & Media Chronicle
        </h2>
        <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
          {world.press.map((article) => (
            <article key={article.id} className="py-4 first:pt-0 last:pb-0 space-y-1">
              <div className="text-xs text-neutral-500">
                Season {article.season} · {article.category}
              </div>
              <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                {article.headline}
              </h3>
              <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                {article.body}
              </p>
              {article.relatedGameId && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedGameId(article.relatedGameId!);
                    setActiveSection('archives');
                  }}
                  className="text-xs underline text-amber-600 dark:text-amber-400 cursor-pointer"
                >
                  Inspect Featured Game
                </button>
              )}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
