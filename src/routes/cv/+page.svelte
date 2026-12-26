<script lang="ts">
	import { DownloadIcon } from 'svelte-feather-icons';
	import type { PageProps } from './$types';
	import type { Block, Line } from './parser.server';
	let { data }: PageProps = $props();
	let downloading = $state(false);
	let failed = $state(false);
	async function download() {
		const cv = data.cv;
		if (!cv || downloading) return;
		downloading = true;
		failed = false;
		try {
			const { downloadCV } = await import('./download');
			await downloadCV($state.snapshot(cv));
		} catch {
			failed = true;
		} finally {
			downloading = false;
		}
	}
	function listAt(items: Block[], start: number) {
		let end = start + 1;
		while (items[end]?.kind === 'bullet') end++;
		return items.slice(start, end);
	}
</script>

{#snippet inline(line: Line)}
	{#each line as run (run)}
		{#snippet text()}{#if run.bold}<strong>{run.text}</strong>{:else}{run.text}{/if}{/snippet}
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- validated external links -->
		{#if run.href}<a href={run.href}>{@render text()}</a>{:else if run.text.trim() === '|'}<span
				class="separator">{@render text()}</span
			>{:else}{@render text()}{/if}
	{/each}
{/snippet}

{#snippet blocks(items: Block[])}
	{#each items as item, i (item)}
		{#if item.kind === 'bullet'}
			{#if items[i - 1]?.kind !== 'bullet'}
				<ul>
					{#each listAt(items, i) as bullet (bullet)}
						<li>
							{@render inline(bullet.line)}{#if bullet.children}{@render blocks(
									bullet.children
								)}{/if}
						</li>
					{/each}
				</ul>
			{/if}
		{:else if item.children}
			<section class:project={item.kind === 'project'}>
				{#if item.kind === 'section'}<h2>{@render inline(item.line)}</h2>
				{:else if item.kind === 'entry'}<h3>{@render inline(item.line)}</h3>
				{:else}<h4>{@render inline(item.line)}</h4>{/if}
				{@render blocks(item.children)}
			</section>
		{:else}
			<p class:period={item.kind === 'period'}>{@render inline(item.line)}</p>
		{/if}
	{/each}
{/snippet}

<main class="cv">
	<h1>CV</h1>
	{#if data.cv}
		<button onclick={download} disabled={downloading}>
			<DownloadIcon size="14" />
			{downloading ? 'Preparing…' : 'Download PDF'}
		</button>
		{#if failed}<p role="alert">Download failed. Please try again.</p>{/if}
		<article>
			<header>
				<p class="name">{@render inline(data.cv.name)}</p>
				<p>{@render inline(data.cv.headline)}</p>
			</header>
			{@render blocks(data.cv.content)}
		</article>
	{:else}
		<p>The CV is temporarily unavailable. Please try again later.</p>
	{/if}
</main>

<style>
	main {
		width: min(210mm, calc(100vw - 1.5rem));
		padding-top: clamp(2em, 3vw, 4em);
		margin-bottom: 2.5rem;
		margin-inline: calc(50% - min(105mm, 50vw - 0.75rem));
		overflow-wrap: anywhere;
	}
	button {
		width: fit-content;
		margin: 0 0 0.4rem auto;
		display: flex;
		align-items: center;
		gap: 0.45rem;
		padding: 0.6rem 0.2rem;
		background: none;
		border: 0;
		color: var(--moody-blue);
		font: 0.75rem var(--font-mono);
		cursor: pointer;
	}
	button:hover {
		text-decoration: underline;
	}
	article {
		padding: clamp(1rem, 5vw, 12mm);
		background: white;
		font-size: 0.875rem;
		line-height: 1.28;
		color: #20232a;
	}
	h3,
	p,
	li {
		color: inherit;
	}
	p {
		line-height: inherit;
	}
	h1 {
		margin: 1em 0 0.5em;
		font-size: clamp(1.5rem, 4vw, 2rem);
		font-weight: 700;
		line-height: 1.5;
		text-align: center;
	}
	header,
	article > p {
		text-align: center;
	}
	.name {
		font-size: clamp(1.35rem, 4vw, 1.75rem);
		line-height: 1.1;
		font-weight: 700;
		letter-spacing: 0.035em;
	}
	p:not(.name) {
		margin-top: 0.2em;
	}
	header p {
		text-wrap: balance;
	}
	header p + p {
		font-size: 1.08em;
		font-weight: 600;
	}
	article > p,
	.period {
		font-size: 0.92em;
	}
	h2 {
		margin: 0.85em 0 0.3em;
		padding-bottom: 0.1em;
		border-bottom: 1px solid currentColor;
		color: var(--martinique);
		font-size: 1em;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.055em;
	}
	h3,
	h4 {
		font-weight: 700;
	}
	h3 {
		margin-top: 0.55em;
		font-size: 1.05em;
	}
	button:disabled {
		cursor: progress;
	}
	.project {
		margin-top: 0.65rem;
	}
	.project + .project {
		border-top: 1px solid #c9cfdb;
		padding-top: 0.65rem;
	}
	h4 {
		margin-bottom: 0.25em;
		color: #334b76;
		border-left: 3px solid currentColor;
		padding-left: 0.5em;
	}
	h2 + section > h3 {
		margin-top: 0;
	}
	p,
	li {
		white-space: pre-line;
	}
	ul {
		padding-left: 1.25em;
		margin: 0.15em 0 0;
		list-style: disc;
	}
	li + li {
		margin-top: 0.12em;
	}
	a,
	a:visited {
		color: var(--moody-blue);
		text-decoration: underline;
		text-underline-offset: 0.13em;
	}
	@media screen and (width > 32rem) {
		article {
			border: 1px solid #e8e8e8;
			box-shadow: 0 2px 12px rgb(0 0 0 / 6%);
		}
	}
	@media (max-width: 32rem) {
		article {
			line-height: 1.35;
		}
		article > p .separator {
			display: block;
			font-size: 0;
		}
	}
	@media print {
		:global(body:has(main.cv) nav),
		:global(body:has(main.cv) footer),
		h1,
		button {
			display: none;
		}
		:global(#svelte:has(main.cv)) {
			display: block;
		}
		:global(#svelte > div:has(main.cv)),
		main {
			width: 100%;
		}
		main {
			margin: 0;
			padding-top: 0;
		}
		article {
			padding: 0;
			font-size: 10pt;
			line-height: 1.2;
		}
		.name {
			font-size: 18pt;
		}
		header,
		h2,
		h3,
		h4 {
			break-after: avoid;
		}
		li {
			break-inside: avoid;
		}
		a,
		a:visited {
			color: inherit;
		}
	}
</style>
