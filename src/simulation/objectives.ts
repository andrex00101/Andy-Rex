import { UniverseWorld, UserSettings } from '../types/chess';
import { deriveAllRivalries } from './universe';

export interface CommissionerObjective {
  id: string;
  title: string;
  description: string;
  targetSection: 'tournaments' | 'live' | 'rivalries' | 'training' | 'teams';
  ctaLabel: string;
}

export const COMMISSIONER_OBJECTIVES: CommissionerObjective[] = [
  {
    id: 'watch_live_match',
    title: 'Observe a Live Broadcast',
    description: 'Watch autonomous AIs play move-by-move in Broadcast or Multi-Board mode.',
    targetSection: 'live',
    ctaLabel: 'Open Live Matches',
  },
  {
    id: 'curate_tournament',
    title: 'Launch or Complete an Event',
    description: 'Curate a field, preview Round 1 matchups, or complete a championship round.',
    targetSection: 'tournaments',
    ctaLabel: 'Go to Tournaments',
  },
  {
    id: 'pin_rivalry',
    title: 'Spotlight a Rivalry',
    description: 'Compare head-to-head stats and pin a recurring pairing to your Dashboard.',
    targetSection: 'rivalries',
    ctaLabel: 'Explore Rivalries',
  },
  {
    id: 'academy_training',
    title: 'Run an Academy Session',
    description: 'Assign focused training to develop an AI competitor or test a tactical puzzle.',
    targetSection: 'training',
    ctaLabel: 'Visit Academy',
  },
  {
    id: 'team_lineup_season',
    title: 'Adjust a Club Lineup or Advance Season',
    description: 'Reorder a club board lineup, review contracts, or advance to Season 2.',
    targetSection: 'teams',
    ctaLabel: 'Manage Teams',
  },
];

export function evaluateAutoCompletedObjectives(
  world: UniverseWorld,
  settings: UserSettings,
  existingCompleted: string[] = []
): string[] {
  const done = new Set(existingCompleted);

  if (world.activeLiveMatches.length > 0 || world.games.some((g) => !g.isImported)) {
    // Watching or completing live/broadcast games can be checked; only auto-mark watch_live_match if live matches exist or user triggered
  }
  if (world.activeLiveMatches.length > 0) {
    done.add('watch_live_match');
  }
  if (
    world.tournaments.some((t) => t.status === 'Completed' || t.currentRound > 1) ||
    world.tournaments.length > 2
  ) {
    done.add('curate_tournament');
  }
  const rivalries = deriveAllRivalries(world.players, world.games);
  if ((settings.pinnedRivalryIds?.length ?? 0) > 0 && rivalries.length > 0) {
    done.add('pin_rivalry');
  }
  if (world.players.some((p) => p.development.trainingHistory.length > 0)) {
    done.add('academy_training');
  }
  if (world.season > 1) {
    done.add('team_lineup_season');
  }

  return Array.from(done);
}
