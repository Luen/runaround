import { error } from '@sveltejs/kit';
import { count, desc, max, sql } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import { newsletterSends, user } from '#lib/server/db/schema.js';
import { isPlaceholderEmail } from '#lib/server/identity.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, setHeaders }) => {
	if (!locals.user?.isAdmin) error(403, 'Admins only');
	setHeaders({ 'cache-control': 'private, no-store' });

	const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
	const latest = max(newsletterSends.sentAt);
	const [[stats], registrations, issues] = await Promise.all([
		db
			.select({
				total: count(),
				recent:
					sql<number>`count(*) filter (where ${user.createdAt} >= ${since}::timestamp)`.mapWith(
						Number
					),
				subscribers: sql<number>`count(*) filter (where ${user.newsletterOptIn})`.mapWith(Number),
				recentSubscribers:
					sql<number>`count(*) filter (where ${user.newsletterOptIn} and ${user.newsletterOptInAt} >= ${since}::timestamptz)`.mapWith(
						Number
					)
			})
			.from(user),
		db
			.select({
				id: user.id,
				name: user.name,
				email: user.email,
				needsEmail: user.needsEmail,
				createdAt: user.createdAt,
				subscribed: user.newsletterOptIn
			})
			.from(user)
			.orderBy(desc(user.createdAt), desc(user.id))
			.limit(10),
		db
			.select({ issue: newsletterSends.issue, processed: count(), latest })
			.from(newsletterSends)
			.groupBy(newsletterSends.issue)
			.orderBy(desc(latest), newsletterSends.issue)
			.limit(5)
	]);

	return {
		stats,
		registrations: registrations.map(({ needsEmail, email, ...runner }) => ({
			...runner,
			email: needsEmail || isPlaceholderEmail(email) ? null : email
		})),
		issues
	};
};
