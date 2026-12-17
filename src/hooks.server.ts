import { redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { building } from '$app/env';
import { isAdminRequestPath } from '#lib/server/admin-gate.js';
import { auth } from '#lib/server/auth.js';
import { assertDatabaseConfigured } from '#lib/server/db/index.js';
import { isPlaceholderEmail } from '#lib/server/identity.js';
import { svelteKitHandler } from 'better-auth/svelte-kit';

// Fail fast at runtime when POSTGRES_URL is missing, but never during the SvelteKit
// build (which imports this module without runtime env vars).
if (!building) assertDatabaseConfigured();

const crawlerLinks =
	'</llms.txt>; rel="describedby", </humans.txt>; rel="author", </sitemap.xml>; rel="sitemap"';

function withCrawlerHints(response: Response): Response {
	const headers = new Headers(response.headers);
	headers.append('Link', crawlerLinks);
	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers
	});
}

export const handle: Handle = async ({ event, resolve }) => {
	if (building) {
		return withCrawlerHints(await svelteKitHandler({ event, resolve, auth, building }));
	}

	const session = await auth.api.getSession({ headers: event.request.headers });
	if (session) {
		event.locals.session = session.session;
		event.locals.user = session.user as App.Locals['user'];
	}

	const path = event.url.pathname;
	const user = event.locals.user;
	if (
		user &&
		(user.needsEmail || isPlaceholderEmail(user.email)) &&
		!path.startsWith('/onboarding') &&
		!path.startsWith('/api/auth') &&
		!path.startsWith('/logout')
	) {
		throw redirect(302, '/onboarding/email');
	}

	if (isAdminRequestPath(event.route.id, path) && !user?.isAdmin) {
		throw redirect(302, '/login');
	}

	return withCrawlerHints(await svelteKitHandler({ event, resolve, auth, building }));
};
