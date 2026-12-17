import type { RGB } from "./dotGridStore";

// Pre-blurred dots. Dots behind text used to live on a second full-screen canvas with a CSS
// `filter: blur(3px)`, which re-blurred the entire viewport every frame: the single most
// expensive thing on the page when the CPU does the compositing. Blurring one dot once and
// stamping it gives the same haze for the price of a few small image draws.

const SIGMA = 3; // px, same as the CSS blur(3px) this replaces
const RADIUS_STEP = 0.25; // px, dot radii are quantized to this many steps (visually lossless)

export interface BlurSprite {
	image: HTMLCanvasElement;
	half: number; // half the sprite's side, in CSS px
}

/** A disc of `radius` px convolved with a gaussian, rendered at `dpr`. */
function renderSprite(radius: number, dpr: number, [r, g, b]: RGB): BlurSprite | null {
	const half = Math.ceil(radius + SIGMA * 3) + 1;
	const size = Math.ceil(half * 2 * dpr);
	const image = document.createElement("canvas");
	image.width = image.height = size;
	const ctx = image.getContext("2d");
	if (!ctx) return null;

	// Anti-aliased disc coverage.
	const mid = (size - 1) / 2;
	let src = new Float32Array(size * size);
	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			src[y * size + x] = Math.min(1, Math.max(0, radius * dpr + 0.5 - Math.hypot(x - mid, y - mid)));
		}
	}

	// Separable gaussian: blur along rows while transposing, twice.
	const sigma = SIGMA * dpr;
	const reach = Math.ceil(sigma * 3);
	const kernel = Array.from({ length: reach * 2 + 1 }, (_, i) => Math.exp(-((i - reach) ** 2) / (2 * sigma * sigma)));
	const sum = kernel.reduce((a, k) => a + k, 0);
	for (let pass = 0; pass < 2; pass++) {
		const out = new Float32Array(size * size);
		for (let y = 0; y < size; y++) {
			for (let x = 0; x < size; x++) {
				let v = 0;
				for (let k = -reach; k <= reach; k++) {
					if (x + k >= 0 && x + k < size) v += src[y * size + x + k] * kernel[k + reach];
				}
				out[x * size + y] = v / sum;
			}
		}
		src = out;
	}

	const data = ctx.createImageData(size, size);
	for (let i = 0; i < src.length; i++) {
		data.data[i * 4] = r;
		data.data[i * 4 + 1] = g;
		data.data[i * 4 + 2] = b;
		data.data[i * 4 + 3] = Math.round(src[i] * 255);
	}
	ctx.putImageData(data, 0, 0);
	return { image, half: size / dpr / 2 };
}

/** Sprite cache, dropped whenever the dot color (theme) or canvas resolution changes. */
export function createBlurSprites() {
	const sprites = new Map<number, BlurSprite | null>();
	let key = "";
	return (radius: number, dpr: number, color: RGB): BlurSprite | null => {
		const nextKey = `${dpr}|${color}`;
		if (nextKey !== key) {
			key = nextKey;
			sprites.clear();
		}
		const step = Math.max(1, Math.round(radius / RADIUS_STEP));
		let sprite = sprites.get(step);
		if (sprite === undefined) {
			sprite = renderSprite(step * RADIUS_STEP, dpr, color);
			sprites.set(step, sprite);
		}
		return sprite;
	};
}
