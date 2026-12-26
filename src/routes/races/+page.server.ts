import { error } from '@sveltejs/kit';
import { filterRaceWindow, rankedLeaderboard } from '#lib/boards.js';
import { effectiveRaceStatus } from '#lib/matching.js';
import { canSeeResults } from '#lib/reveal.js';
import { db } from '#lib/server/db/index.js';
import { attempts, races } from '#lib/server/db/schema.js';
import { raceListingColumns } from '#lib/server/race-select.js';
import { desc, inArray } from 'drizzle-orm';
import type { PageServerLoad } from './$types';

type BoardLeader = { name: string; timeMs: number };

function leaderFromBoard(rows: Parameters<typeof rankedLeaderboard>[0]): BoardLeader | null {
	const [top] = rankedLeaderboard(rows);
	if (!top) return null;
	return { name: top.name, timeMs: top.timeMs };
}

export const load: PageServerLoad = async ({ url, locals }) => {
	const surface = url.searchParams.get('surface');
	try {
		// Drafts are never public (#237). Omit gpx / courseGeojson (#260).
		const all = (
			await db.select(raceListingColumns).from(races).orderBy(desc(races.startsAt))
		).filter((r) => r.status !== 'draft');
		const filtered =
			surface === 'road' || surface === 'trail' ? all.filter((r) => r.surface === surface) : all;

		const ids = filtered.map((r) => r.id);
		const attemptRows =
			ids.length === 0
				? []
				: await db
						.select({
							id: attempts.id,
							raceId: attempts.raceId,
							userId: attempts.userId,
							stravaAthleteId: attempts.stravaAthleteId,
							timeMs: attempts.timeMs,
							startedAt: attempts.startedAt,
							importedName: attempts.importedName,
							source: attempts.source,
							effortUrl: attempts.effortUrl
						})
						.from(attempts)
						.where(inArray(attempts.raceId, ids));

		const byRace = new Map<string, typeof attemptRows>();
		for (const row of attemptRows) {
			const list = byRace.get(row.raceId);
			if (list) list.push(row);
			else byRace.set(row.raceId, [row]);
		}

		const racesWithSummaries = filtered.map((race) => {
			// Derive status from the clock (#221) so a finished race shows its winner
			// even before the worker persists the transition.
			const status = effectiveRaceStatus(race);
			// Embargoed races (#206) must not leak a leader or time in the listing.
			const raceAttempts = canSeeResults(race, locals.user) ? (byRace.get(race.id) ?? []) : [];
			const allTime = leaderFromBoard(raceAttempts);
			const raceWinner =
				status === 'closed'
					? leaderFromBoard(filterRaceWindow(raceAttempts, race.startsAt, race.endsAt))
					: null;
			return { ...race, status, allTime, raceWinner };
		});

		return {
			races: racesWithSummaries,
			surface: surface === 'road' || surface === 'trail' ? surface : 'all'
		};
	} catch (err) {
		console.error(err);
		error(503, 'Races are temporarily unavailable. Please try again shortly.');
	}
};
