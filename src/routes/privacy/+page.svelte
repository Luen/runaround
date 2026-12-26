<script lang="ts">
	import { page } from '$app/state';
	import Seo from '#lib/components/Seo.svelte';
</script>

<Seo
	title="Privacy policy | RunAround"
	description="How RunAround uses GPS data, publishes race results, and handles requests to access, correct, or delete your information."
	origin={page.data.origin}
	path="/privacy"
/>

<article class="prose max-w-3xl prose-stone prose-a:text-green-900">
	<h1>Privacy policy</h1>
	<p class="text-sm text-stone-600">Effective 26 December 2026</p>
	<p>
		Luen Kent Warneke (ABN 14 471 836 250) operates RunAround, a free community running platform in
		Townsville, Queensland, Australia. In this policy, "we" means RunAround. You can browse courses
		and results without an account.
	</p>
	<aside class="border-l-4 border-green-800 bg-green-50 px-5 py-1">
		<p>
			<strong>Before you share a run</strong><br />
			A run that matches a course can put your name, date, and time on a public leaderboard. This can
			reveal where and when you ran. A private activity on a connected service may still produce a public
			RunAround result. If that matters to you, avoid connecting that account or uploading the activity.
		</p>
	</aside>

	<h2>What we collect and why</h2>
	<ul>
		<li>
			<strong>Your account.</strong> We use your name, email address, profile image if supplied, and linked
			account IDs to sign you in, identify your results, and contact you. We store authorisation tokens
			for connected services so we can sync activities.
		</li>
		<li>
			<strong>Strava.</strong> With your permission, we can read your profile and activities, including
			private activities. We can store run summaries and route outlines even when a run does not match
			a course. We use GPS points, timestamps, and segment efforts to check matches.
		</li>
		<li>
			<strong>Garmin Connect.</strong> When available, this optional connection lets Garmin send activity
			details after you authorise access. We queue incoming data and use activity IDs, sport, start time,
			distance, duration, and timestamped locations to identify runs, avoid duplicates, and calculate
			results. We request the Activity API for this purpose.
		</li>
		<li>
			<strong>GPX and FIT files.</strong> We read the run name, location, and timing data in your file.
			We keep matched run records and a track fingerprint to detect duplicate uploads. Unmatched uploads
			are discarded. Administrators can review unusual times, GPS jumps, and possible duplicates.
		</li>
	</ul>
	<p>
		We compare runs with published courses to calculate times and rankings. We can keep a reduced
		series of GPS points and times for the course effort, including detours, to identify runners who
		completed a team event together. A GPS track can reveal sensitive places such as your home. Only
		share activities you are comfortable having us process.
	</p>

	<h2>What other people can see</h2>
	<p>
		Public race and all-time results can include your name, place, time, run date, completion count,
		teammates, and a link to a Strava effort. Some older results come from imported Strava
		leaderboards. The public map shows the race course. We do not put your email address, account
		tokens, or individual GPS trace on the leaderboard.
	</p>
	<p>
		Administrators can see results before a scheduled release. After publication, visitors may copy
		results and search engines may index them. Race announcements and newsletters may name winners.
	</p>

	<h2>Emails and website data</h2>
	<p>
		We use email for account access where available, race updates, and results. We send newsletters
		and new-race announcements to subscribers. You can unsubscribe using the email link or change
		your preference in My results. We keep delivery records to avoid duplicate messages and suppress
		failed addresses.
	</p>
	<p>
		We use cookies for sign-in and account connections. Your browser may cache site files. Session
		records and server logs can include your IP address, browser details, request path, and time. We
		use these to operate and protect the site, investigate errors, and limit repeated requests. When
		enabled, Vercel Web Analytics measures page visits and Speed Insights measures loading
		performance.
	</p>

	<h2>Who processes the data</h2>
	<p>
		Vercel hosts our website and receives activity notifications. Our background worker processes
		runs. Supabase hosts our database in Sydney, Australia. Cloudflare handles website traffic and
		email delivery. When you view a map, Wanderstories, MapTiler, or OpenStreetMap may receive your
		IP address and requests for the map area you view.
	</p>
	<p>
		These providers and connected services may process information outside Australia, including in
		the United States. Locations vary by service. We do not sell your personal information. We may
		disclose information if required by law.
	</p>

	<h2>Retention and disconnection</h2>
	<p>
		We keep account and activity records to maintain your history and race results. All-time results
		can remain online after a race ends. We have no fixed expiry for those records. Background jobs
		can retain original activity details after processing. Logs and backups may persist after
		deletion from the live site.
	</p>
	<p>
		Revoke RunAround's access in Strava's connected app settings to stop future syncing. For Garmin,
		use Disconnect Garmin in My results when connected, or revoke access through Garmin Connect.
		Disconnecting does not automatically erase earlier records. Contact us to request removal.
	</p>

	<h2>Access, corrections, deletion, and complaints</h2>
	<p>
		Email <a href="mailto:info@runaround.com.au">info@runaround.com.au</a> to request a copy of your data,
		correct a result, remove an activity, delete your account, or raise a privacy concern. Include the
		relevant course and date if applicable. Please do not send passwords or access tokens.
	</p>
	<p>
		We may need to verify your identity. We will investigate, reply by email, and explain any
		information we need to retain. If you are unhappy with our response, you can contact the <a
			href="https://www.oaic.gov.au/privacy/privacy-complaints"
		>
			Office of the Australian Information Commissioner
		</a>
		for advice about your options.
	</p>
	<p>We will publish changes on this page and update the effective date.</p>
</article>
