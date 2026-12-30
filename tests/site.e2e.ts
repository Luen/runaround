import { expect, test } from '@playwright/test';

test('home and races pages render', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByRole('heading', { name: /run the city/i })).toBeVisible();
	await page.goto('/races');
	await expect(page.getByRole('heading', { name: 'Races' })).toBeVisible();
	await page.goto('/about');
	await expect(page.getByRole('heading', { name: 'About RunAround' })).toBeVisible();
	await page.goto('/contact');
	await expect(page.getByRole('link', { name: 'info@runaround.com.au' })).toBeVisible();
	await page.goto('/login');
	await expect(page.getByRole('button', { name: /strava/i })).toBeVisible();
});

test('race page shows both leaderboards', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto('/races/30500288');
	await expect(page.locator('canvas.maplibregl-canvas').first()).toBeVisible();
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Race results' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Overall' })).toBeVisible();
	await page.getByRole('button', { name: 'Overall' }).click();
	await expect(page.getByRole('heading', { name: /overall/i })).toBeVisible();
	await page.getByRole('button', { name: 'Race results' }).click();
	await expect(page.getByRole('heading', { name: 'Race window' })).toBeVisible();
	expect(errors).toEqual([]);
});

test('privacy information is public before sign-in', async ({ page }) => {
	await page.goto('/login');
	await page.getByRole('link', { name: 'How we use your data' }).click();
	await expect(page).toHaveURL(/\/privacy$/);
	await page.goto('/login');
	await page.getByRole('link', { name: 'Privacy policy' }).click();
	await expect(page).toHaveURL(/\/privacy$/);
	await expect(page.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'info@runaround.com.au' })).toHaveAttribute(
		'href',
		'mailto:info@runaround.com.au'
	);
});

test('past races can be hidden and shown again on the homepage', async ({ page }) => {
	await page.goto('/');
	await expect(page.locator('canvas.maplibregl-canvas').first()).toBeVisible();
	const toggle = page.getByRole('checkbox', { name: /show past races/i });
	const past = page.getByRole('region', { name: 'Past races' });
	await toggle.uncheck();
	await expect(past).toHaveCount(0);
	const course = page.waitForRequest('**/races/30500288/course.json');
	await toggle.check();
	await course;
	await expect(past.locator('a[href="/races/30500288"]')).toBeVisible();
	await toggle.uncheck();
	await expect(past).toHaveCount(0);
});
