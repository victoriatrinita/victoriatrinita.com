<script lang="ts">
	import { onMount } from 'svelte';

	let portrait: HTMLImageElement;
	let canvas: HTMLCanvasElement;
	let ready = $state(false);
	let pinned = $state(false);
	let hovering = $state(false);

	function preparePreview() {
		if (ready || !portrait.naturalWidth) return;
		const ctx = canvas.getContext('2d');
		if (!ctx) return;

		const { width, height } = canvas;
		ctx.drawImage(portrait, 0, 0, width, height);
		const pixels = ctx.getImageData(0, 0, width, height);
		const { data } = pixels;
		const gray = new Float32Array(width * height);
		for (let i = 0; i < gray.length; i++) {
			const offset = 4 * i;
			const luminance = 0.299 * data[offset] + 0.587 * data[offset + 1] + 0.114 * data[offset + 2];
			gray[i] = (luminance / 255) ** 0.84;
		}

		// Floyd–Steinberg dithering spreads each pixel's error to unprocessed neighbors.
		const paper = [255, 255, 255];
		const ink = [33, 76, 219];
		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				const i = y * width + x;
				const white = gray[i] > 0.5;
				const error = (gray[i] - Number(white)) / 16;
				data.set(white ? paper : ink, 4 * i);
				if (x < width - 1) gray[i + 1] += 7 * error;
				if (y === height - 1) continue;
				if (x > 0) gray[i + width - 1] += 3 * error;
				gray[i + width] += 5 * error;
				if (x < width - 1) gray[i + width + 1] += error;
			}
		}
		ctx.putImageData(pixels, 0, 0);
		ready = true;
	}

	onMount(preparePreview);
</script>

<figure>
	<div class="drawing">
		<button
			type="button"
			disabled={!ready}
			aria-label="Keep the blue dithered portrait of Victoria visible"
			aria-pressed={pinned}
			onpointerenter={(event) => (hovering = event.pointerType === 'mouse')}
			onpointerleave={() => (hovering = false)}
			onclick={() => {
				hovering = false;
				pinned = !pinned;
			}}
		>
			<img
				bind:this={portrait}
				onload={preparePreview}
				src="/assets/about/ori.jpg"
				width="771"
				height="978"
				alt="Victoria in a red shirt and bucket hat in front of a cathedral"
			/>
			<canvas
				bind:this={canvas}
				width="164"
				height="208"
				aria-hidden="true"
				hidden={!ready || !(pinned || hovering)}
			></canvas>
		</button>
		<svg viewBox="0 0 220 279" aria-hidden="true">
			<path
				d="M0 -9v-24M220 -9v-24M0 -22h220M-4 -18l8 -8M216 -18l8 -8M229 0h24M229 279h24M242 0v279M238 4l8 -8M238 283l8 -8M-11 0h7M0 -11v7M224 0h7M220 -11v7M-11 279h7M0 283v7M220 283v7"
			/>
			<text x="110" y="-22">771 px</text>
			<text transform="translate(242 139.5) rotate(90)">978 px</text>
		</svg>
	</div>
	{#if ready}
		<figcaption>hover to preview · tap or click to toggle</figcaption>
	{/if}
</figure>

<style>
	figure {
		width: min(100%, 20rem);
		min-width: 0;
		margin-top: 3rem;
		font: 0.6875rem/1.5 var(--font-mono);
		text-align: center;
	}

	.drawing {
		position: relative;
		width: 79.375%;
		margin-left: 7%;
		color: #214cdb;
	}

	button {
		display: block;
		width: 100%;
		border: none;
		padding: 0;
		background: transparent;
	}

	button:enabled {
		cursor: pointer;
	}

	button:focus-visible {
		outline: 2px solid #214cdb;
		outline-offset: 3px;
	}

	img {
		display: block;
		width: 100%;
		height: auto;
	}

	canvas,
	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	canvas {
		image-rendering: pixelated;
	}

	svg {
		overflow: visible;
	}

	path {
		fill: none;
		stroke: currentColor;
	}

	text {
		fill: currentColor;
		text-anchor: middle;
		dominant-baseline: central;
		paint-order: stroke;
		stroke: white;
		stroke-width: 8px;
	}

	figcaption {
		margin-top: 1.5rem;
		color: var(--dusty-gray);
	}
</style>
