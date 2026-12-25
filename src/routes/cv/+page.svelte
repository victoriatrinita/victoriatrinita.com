<script lang="ts">
	import type { PageProps } from './$types';
	import type { Block, Line } from './parser.server';
	let { data }: PageProps = $props();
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
		{#if run.href}<a href={run.href}>{@render text()}</a>{:else}{@render text()}{/if}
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
			<section>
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
	{#if data.cv}
		<header>
			<h1>{@render inline(data.cv.name)}</h1>
			<p>{@render inline(data.cv.headline)}</p>
			<button onclick={() => window.print()}>Print / Save PDF</button>
		</header>
		{@render blocks(data.cv.content)}
	{:else}
		<h1>CV</h1>
		<p>The CV is temporarily unavailable. Please try again later.</p>
	{/if}
</main>

<style>
	main {
		width: min(880px, calc(100vw - 2rem));
		margin-inline: calc(50% - min(440px, 50vw - 1rem));
		padding: 3rem 0;
		line-height: 1.6;
		overflow-wrap: anywhere;
	}
	header {
		margin-bottom: 1rem;
	}
	h1 {
		font-size: clamp(2rem, 5vw, 3rem);
		line-height: 1.15;
		letter-spacing: -0.03em;
	}
	header p {
		font-size: 1.3rem;
		color: var(--moody-blue);
	}
	button,
	.period,
	h2 {
		font: 0.85rem/1.6 var(--font-mono);
	}
	button {
		background: none;
		color: var(--moody-blue);
		border: 1px solid var(--alto);
		padding: 0.45rem 0.75rem;
		cursor: pointer;
		margin-top: 0.75rem;
	}
	h2 {
		border-top: 1px solid var(--alto);
		padding-top: 1rem;
		margin-top: 2rem;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: var(--moody-blue);
	}
	h3 {
		margin-top: 1rem;
		font-size: 1.4rem;
	}
	h4 {
		margin-top: 0.9rem;
		font-size: 1.1rem;
	}
	p,
	li {
		margin-top: 0.3rem;
		white-space: pre-wrap;
	}
	ul {
		padding-left: 1.4rem;
		margin: 0.4rem 0;
		list-style: disc;
	}
	a {
		color: inherit;
		text-underline-offset: 0.2em;
	}
	@media print {
		:global(body:has(main.cv) nav),
		:global(body:has(main.cv) footer),
		button {
			display: none;
		}
		main {
			width: 100%;
			margin: 0;
			padding: 0;
			font-size: 11pt;
		}
		h1,
		h2,
		h3,
		h4 {
			break-after: avoid;
		}
		li {
			break-inside: avoid;
		}
	}
</style>
