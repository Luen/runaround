import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { sql } from 'drizzle-orm';

vi.mock('./db', async () => {
	const { default: postgres } = await import('postgres');
	const { drizzle } = await import('drizzle-orm/postgres-js');
	const schema = await import('./db/schema');
	const configured = process.env.RUNAROUND_TEST_POSTGRES_URL;
	if (configured && !new URL(configured).pathname.endsWith('/runaround_test'))
		throw new Error('Tests require runaround_test');
	const postgresClient = postgres(configured ?? 'postgres://unused@127.0.0.1:1/runaround_test');
	return { postgresClient, db: drizzle(postgresClient, { schema }) };
});

import { db, postgresClient } from './db';
import { newsletterSends, user } from './db/schema';
import { load } from '../../routes/admin/+page.server';

function dashboard(isAdmin?: boolean, setHeaders = vi.fn()) {
	return load({
		locals: { user: isAdmin === undefined ? null : { isAdmin } },
		setHeaders
	} as never);
}

it.each([undefined, false])('rejects dashboard access with isAdmin=%s', async (role) => {
	await expect(dashboard(role)).rejects.toMatchObject({ status: 403 });
});

afterAll(async () => {
	await postgresClient.end();
});

describe.skipIf(!process.env.RUNAROUND_TEST_POSTGRES_URL)('admin dashboard (Postgres)', () => {
	beforeAll(async () => {
		await migrate(db, { migrationsFolder: 'drizzle' });
		await db.execute(sql`truncate table "user" cascade`);
	});

	it('counts all accounts but returns only recent registrations and grouped issue records', async () => {
		const now = new Date();
		await db.insert(user).values(
			Array.from({ length: 11 }, (_, i) => ({
				id: String(i),
				name: 'Runner',
				email: i === 0 ? 'pending@users.runaround.invalid' : i + '@example.test',
				createdAt: new Date(now.getTime() - (i * 5 + 1) * 86400000),
				needsEmail: false,
				newsletterOptIn: i === 1 || i === 10,
				newsletterOptInAt: i === 1 ? now : null
			}))
		);
		await db
			.insert(newsletterSends)
			.values(['1', '10'].map((userId) => ({ userId, issue: 'monthly-2026-12' })));
		const headers = vi.fn();
		const data = await dashboard(true, headers);
		expect(headers).toHaveBeenCalledWith({ 'cache-control': 'private, no-store' });
		expect(data).toMatchObject({
			stats: { total: 11, recent: 6, subscribers: 2, recentSubscribers: 1 },
			issues: [{ issue: 'monthly-2026-12', processed: 2 }]
		});
		expect(data?.registrations).toHaveLength(10);
		expect(data?.registrations[0]).toMatchObject({ id: '0', email: null });
		expect(data?.registrations[1].email).toBe('1@example.test');
	});
});
