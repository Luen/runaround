<script lang="ts">
	import { resolve } from '$app/paths';
	import { enhance } from '$app/forms';
	import Seo from '#lib/components/Seo.svelte';
	import CourseDrawer from '#lib/components/CourseDrawer.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let courseMode = $state<'upload' | 'draw'>('upload');
	let courseBusy = $state(false);
</script>

<Seo
	title="Admin races — RunAround"
	description="Manage RunAround virtual races — publish road and trail courses for Townsville runners."
	origin={data.origin}
	path="/admin/races"
	noindex
/>

<h1 class="text-3xl font-bold">Races</h1>
<p class="mt-2 text-stone-600">Publish Road or Trail courses. Runners cannot create races.</p>

<form
	method="post"
	action="?/create"
	enctype="multipart/form-data"
	class="mt-6 space-y-3 rounded-xl border border-stone-200 bg-white p-4"
	use:enhance={({ cancel }) => {
		if (courseMode === 'draw' && courseBusy) cancel();
	}}
>
	<h2 class="font-semibold">New race</h2>
	<label class="block text-sm">
		Title
		<input class="mt-1 w-full rounded-md border px-3 py-2" name="title" required />
	</label>
	<label class="block text-sm">
		Description
		<textarea class="mt-1 w-full rounded-md border px-3 py-2" name="description" required
		></textarea>
	</label>
	<label class="block text-sm">
		Surface
		<select class="mt-1 w-full rounded-md border px-3 py-2" name="surface">
			<option value="road">Road</option>
			<option value="trail">Trail</option>
		</select>
	</label>
	<label class="block text-sm">
		Starts
		<input
			class="mt-1 w-full rounded-md border px-3 py-2"
			type="datetime-local"
			name="startsAt"
			required
		/>
	</label>
	<label class="block text-sm">
		Ends
		<input
			class="mt-1 w-full rounded-md border px-3 py-2"
			type="datetime-local"
			name="endsAt"
			required
		/>
	</label>
	<label class="block text-sm">
		Hide results until (optional, Brisbane time)
		<input
			class="mt-1 w-full rounded-md border px-3 py-2"
			type="datetime-local"
			name="resultsRevealAt"
		/>
		<span class="text-xs text-stone-500">
			Times and places stay hidden from everyone except admins until this moment.
		</span>
	</label>
	<fieldset class="grid gap-3 rounded-md border border-stone-200 p-3 sm:grid-cols-3">
		<legend class="px-1 text-sm font-medium">Team board (optional)</legend>
		<label class="block text-sm">
			Team size
			<input
				class="mt-1 w-full rounded-md border px-3 py-2"
				type="number"
				min="2"
				max="20"
				name="teamSize"
				placeholder="Off"
			/>
		</label>
		<label class="block text-sm">
			Max separation (m)
			<input
				class="mt-1 w-full rounded-md border px-3 py-2"
				type="number"
				min="50"
				name="teamMaxSeparationM"
				value="1000"
			/>
		</label>
		<label class="block text-sm">
			Max start/finish gap (s)
			<input
				class="mt-1 w-full rounded-md border px-3 py-2"
				type="number"
				min="10"
				name="teamMaxStartGapS"
				value="300"
			/>
		</label>
	</fieldset>
	<label class="block text-sm">
		Optional Strava segment ID
		<input class="mt-1 w-full rounded-md border px-3 py-2" name="stravaSegmentId" />
	</label>
	<fieldset class="space-y-3">
		<legend class="text-sm font-medium">Course</legend>
		<div class="flex gap-4 text-sm">
			<label class="flex items-center gap-1">
				<input type="radio" bind:group={courseMode} value="upload" /> Upload GPX
			</label>
			<label class="flex items-center gap-1">
				<input type="radio" bind:group={courseMode} value="draw" /> Draw on map
			</label>
		</div>
		{#if courseMode === 'upload'}
			<input
				class="w-full"
				type="file"
				name="gpx"
				accept=".gpx,application/gpx+xml,text/xml"
				required
			/>
		{:else}
			<CourseDrawer routingAvailable={data.routingAvailable} bind:busy={courseBusy} />
		{/if}
	</fieldset>
	<button
		class="rounded-full bg-green-800 px-4 py-2 text-white"
		type="submit"
		disabled={courseMode === 'draw' && courseBusy}
	>
		Publish race
	</button>
	{#if form?.message}
		<p class="text-red-700">{form.message}</p>
	{/if}
</form>

<h2 class="mt-10 text-xl font-semibold">All races</h2>
<ul class="mt-3 space-y-2">
	{#each data.races as race (race.id)}
		<li class="flex flex-wrap items-baseline gap-x-3">
			<a
				class="font-medium text-green-900 underline"
				href={resolve('/races/[id]', { id: race.slug })}
			>
				{race.title}
			</a>
			<span class="text-sm text-stone-500">{race.surface} · {race.status}</span>
			{#if race.editable}
				<a class="text-sm underline" href={resolve('/admin/races/[id]', { id: race.slug })}>Edit</a>
			{:else}
				<a
					class="text-sm text-stone-500 underline"
					href={resolve('/admin/races/[id]', { id: race.slug })}
					title="Finished races are read-only"
				>
					View (locked)
				</a>
			{/if}
		</li>
	{/each}
</ul>
