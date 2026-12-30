<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatDateTime } from '#lib/dates.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<title>Admin | RunAround</title>
	<meta name="robots" content="noindex,nofollow" />
</svelte:head>

<header class="flex flex-wrap items-center justify-between gap-4">
	<h1 class="text-3xl font-bold tracking-tight">Admin</h1>
	<a
		href={resolve('/admin/races')}
		class="rounded-full bg-green-800 px-4 py-2 text-white hover:bg-green-900"
	>
		Manage races
	</a>
</header>

<dl class="mt-6 grid gap-4 sm:grid-cols-2">
	{#each [{ label: 'Registered accounts', total: data.stats.total, recent: data.stats.recent, action: 'joined' }, { label: 'Newsletter subscribers', total: data.stats.subscribers, recent: data.stats.recentSubscribers, action: 'opted in' }] as metric (metric.label)}
		<div class="rounded-2xl border border-stone-200 bg-white p-5">
			<dt class="font-medium text-stone-700">{metric.label}</dt>
			<dd class="mt-1 text-3xl font-bold text-green-900">{metric.total}</dd>
			<dd class="mt-1 text-sm text-stone-600">
				{metric.recent}
				{metric.action} in the last 30 days
			</dd>
		</div>
	{/each}
</dl>

<section class="mt-8">
	<h2 class="text-xl font-semibold">Latest registrations</h2>
	<ul class="mt-2 divide-y divide-stone-200">
		{#each data.registrations as runner (runner.id)}
			<li class="flex flex-wrap items-center justify-between gap-2 py-3">
				<div class="min-w-0 wrap-anywhere">
					<p class="font-medium">{runner.name}</p>
					<p class="text-sm text-stone-600">{runner.email ?? 'Email pending'}</p>
				</div>
				<div class="text-sm text-stone-700 sm:text-right">
					<p>{formatDateTime(runner.createdAt)} AEST</p>
					<p>{runner.subscribed ? 'Subscribed' : 'Not subscribed'}</p>
				</div>
			</li>
		{:else}
			<li class="py-3 text-stone-600">No registrations yet.</li>
		{/each}
	</ul>
</section>

<section class="mt-8">
	<h2 class="text-xl font-semibold">Recent newsletters</h2>
	<p class="mt-1 text-sm text-stone-600">
		Processed recipients include suppressed addresses. Delivery is unconfirmed.
	</p>
	<ul class="mt-2 divide-y divide-stone-200">
		{#each data.issues as issue (issue.issue)}
			<li class="flex flex-wrap items-center justify-between gap-2 py-3">
				<div class="min-w-0 wrap-anywhere">
					<p class="font-medium">{issue.issue}</p>
					{#if issue.latest}<p class="text-sm text-stone-600">
							Last processed {formatDateTime(issue.latest)} AEST
						</p>{/if}
				</div>
				<p>{issue.processed} processed</p>
			</li>
		{:else}
			<li class="py-3 text-stone-600">No newsletters processed yet.</li>
		{/each}
	</ul>
</section>
