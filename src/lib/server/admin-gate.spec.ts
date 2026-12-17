import { describe, expect, it } from 'vitest';
import { isAdminRequestPath } from './admin-gate';

describe('isAdminRequestPath', () => {
	it('matches literal /admin pathnames', () => {
		expect(isAdminRequestPath(null, '/admin/races')).toBe(true);
		expect(isAdminRequestPath(undefined, '/admin')).toBe(true);
	});

	it('matches percent-encoded admin pathnames', () => {
		expect(isAdminRequestPath(null, '/%61dmin/races')).toBe(true);
		expect(isAdminRequestPath(null, '/%61%64min/races')).toBe(true);
	});

	it('matches resolved SvelteKit route IDs even if pathname differs', () => {
		expect(isAdminRequestPath('/admin/races/[id]', '/other')).toBe(true);
	});

	it('ignores non-admin paths and malformed percent-encoding', () => {
		expect(isAdminRequestPath('/races/[id]', '/races/townsville')).toBe(false);
		expect(isAdminRequestPath(null, '/%E0%A4%A')).toBe(false);
	});
});
