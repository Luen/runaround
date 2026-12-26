/**
 * Match both SvelteKit's resolved route ID and the raw/percent-decoded URL
 * pathname so encoded variants like `/%61dmin/...` cannot slip past the hook.
 */
export function isAdminRequestPath(routeId: string | null | undefined, pathname: string): boolean {
	if (routeId?.startsWith('/admin')) return true;
	if (pathname.startsWith('/admin')) return true;
	try {
		return decodeURIComponent(pathname).startsWith('/admin');
	} catch {
		return false;
	}
}
