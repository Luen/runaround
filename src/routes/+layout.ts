import { browser, dev } from '$app/env';
import { inject } from '@vercel/analytics';
import { injectSpeedInsights } from '@vercel/speed-insights';

// The SvelteKit wrappers still import $app/stores, removed in Kit 3.
if (browser) {
	inject({ mode: dev ? 'development' : 'production', framework: 'sveltekit' });
	injectSpeedInsights({ framework: 'sveltekit' });
}
