"use client";

import { useEffect, useRef } from "react";
import styles from "./DotGrid.module.css";
import { getParams, setParams, subscribe } from "./dotGridStore";
import { dotGridSupported } from "./canRender";
import { createBlurSprites } from "./blurSprites";
import { createFrameMonitor } from "./liteEffects";
import { AutoState, createAutoState, bounceStep, AUTO_SPEED } from "./autoPointer";

interface Follower {
	x: number;
	y: number;
}
interface Dot {
	x: number;
	y: number;
	a: number; // current eased opacity
	m: number; // current eased text-proximity mask (0 = clear of text, 1 = under text)
	mt: number; // target text mask, refreshed when text rects are re-measured
}

const FOLLOWER_COUNT = 6;
const HEAD_EASE = 0.35; // how fast the head follower tracks the pointer
const TOUCH_EASE = 0.055; // how fast the virtual pointer slides toward an active touch (low = smooth, gradual)
const DOT_BASE_RADIUS = 1.1; // px, before growth
const MAX_DPR = 2;
// Dots are drawn batched by opacity, quantized to this many levels (visually lossless).
const ALPHA_BUCKETS = 64;
// Min ms between canvas redraws. High-refresh displays (120Hz ProMotion) would otherwise
// redraw a full-screen, high-DPI canvas twice as often, doubling GPU work, and since every
// ease below is per-frame the blob would also move ~2x faster there. 12ms keeps 60Hz at
// every frame, takes every other frame at 120Hz and lands near 72fps at 144Hz.
const MIN_FRAME_MS = 12;
// The easing constants are tuned per 60Hz frame. When frames come slower, the motion runs
// this many 60Hz steps per redraw, so the blob keeps its speed instead of wading.
const STEP_MS = 1000 / 60;
const MAX_STEPS = 6;
// Lite mode (slow frames and no graphics acceleration, see liteEffects.ts).
const LITE_FRAME_MS = 30;
const LITE_DPR = 1;

// Ambient wave: a few broad, mostly vertical bands of light that sweep across the grid.
// Each train is a long crest line whose travel direction wobbles slowly (so the bands lean
// in irregular, changing directions) and whose crest bends along a moving ripple. Each
// sloshes back and forth (sinusoidal phase sweep) on top of a slow one-way drift, at
// incommensurate tempos so the bands never line up the same way twice. Trains combine as a
// soft union, so they read as separate bands that brighten where they cross, never blobs.
// A crest ILLUMINATES dots: resting dots brighten (lighter in dark mode, darker in light
// mode) and dots inside the cursor blob brighten further. Nothing is ever dimmed.
interface WaveTrain {
	deg: number; // mean travel direction (crests run perpendicular; ~0/180 = vertical bands)
	wobbleDeg: number; // how far the direction swings either way
	wobbleSpeed: number; // radians / s of that swing
	k: number; // wavenumber (2π / wavelength px)
	weight: number; // crest strength (0..1)
	period: number; // seconds per back-and-forth cycle
	sweep: number; // phase travelled each way (radians)
	drift: number; // slow one-way phase drift (radians / s), keeps the pattern evolving
	bendAmp: number; // px the crest line bends
	bendK: number; // wavenumber of the bend along the crest
	bendSpeed: number; // radians / s the bend travels along the crest
	offset: number; // phase offset so trains start out of step
}
const train = (wavelength: number, rest: Omit<WaveTrain, "k">): WaveTrain => ({ k: (Math.PI * 2) / wavelength, ...rest });
const WAVE_TRAINS: WaveTrain[] = [
	train(1150, { deg: 8, wobbleDeg: 20, wobbleSpeed: 0.07, weight: 1, period: 19, sweep: Math.PI * 1.6, drift: 0.09, bendAmp: 80, bendK: (Math.PI * 2) / 1100, bendSpeed: 0.27, offset: 0 }),
	train(1500, { deg: 166, wobbleDeg: 24, wobbleSpeed: -0.053, weight: 0.85, period: 26.3, sweep: Math.PI * 1.3, drift: -0.06, bendAmp: 110, bendK: (Math.PI * 2) / 1500, bendSpeed: -0.19, offset: 2.3 }),
	train(1850, { deg: -24, wobbleDeg: 18, wobbleSpeed: 0.041, weight: 0.7, period: 33.1, sweep: Math.PI * 1.1, drift: 0.045, bendAmp: 130, bendK: (Math.PI * 2) / 1900, bendSpeed: 0.15, offset: 4.6 }),
];
// Crest band width: the part of each cosine above this level is lit (0.45 ≈ a third of
// the wavelength, 0.68 ≈ a fifth), ramped with smoothstep so band edges are soft.
const WAVE_BAND_FLOOR = 0.68;

// Readability: where the lit blob sits behind text, its dots cross-fade to pre-blurred
// sprites (see blurSprites.ts), so they soften into a haze instead of competing with the letters.
// The mask is per dot, measured from the text's own line boxes and feathered at the edges,
// so there is no box: just dots that go soft as they approach the words.
const TEXT_FEATHER = 12; // px, soft falloff from a glyph box's edge to fully sharp
// Line boxes include line-height leading above and below the letters; trim this share of
// the box height off the top and bottom so the blur hugs the glyphs.
const TEXT_LINE_INSET = 0.16;
const TEXT_MASK_EASE = 0.12; // per-frame ease of the mask, smooths scroll / typewriter changes
const TEXT_MEASURE_MS = 250; // re-measure interval for text that changes on its own (typewriter)
const TEXT_BLUR_DIM = 0.7; // blurred dots keep this share of their opacity
const TEXT_LIT_RAMP = 0.22; // opacity above the resting level over which blur fades in
// Text inside these is ignored (the nav has its own glass; aria-hidden is decorative).
const TEXT_IGNORE = "nav, [aria-hidden='true'], [data-dotgrid-ignore]";

// Click ripples: a ring of light that expands from the click point. It joins the wave
// field (so it reads as a crest itself, brightening resting and blob dots) and shifts the phase of the
// ambient trains as it passes, so their bands visibly bend around it.
const RIPPLE_SPEED = 380; // px / s the ring expands
const RIPPLE_WIDTH = 46; // px, ring thickness (gaussian sigma)
const RIPPLE_LIFE_S = 4.5; // seconds until a ripple is dropped
const RIPPLE_DECAY_S = 1.6; // amplitude time constant
const RIPPLE_FIELD = 0.9; // crest strength of the ring at its peak
const RIPPLE_PHASE = 1.4; // radians the ring pushes ambient crests as it passes
const RIPPLE_MAX = 6;
interface Ripple {
	x: number;
	y: number;
	t0: number; // seconds, same clock as the rAF timestamp
}


function smoothstep(t: number): number {
	return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
}

// Cheap angular pseudo-noise (sum of sines) that evolves over time, giving the
// blob an irregular, wobbling, organic edge instead of a clean circle.
function edgeNoise(angle: number, t: number): number {
	return Math.sin(angle * 3 + t) * 0.5 + Math.sin(angle * 5 - t * 1.3 + 1.7) * 0.3 + Math.sin(angle * 2 + t * 0.6 + 4.1) * 0.2;
}

// One path + one fill per opacity level instead of one per dot (~700 → ≤64 fill calls per
// frame). Fewer draw calls means less raster work each frame. Empties the queues.
function drawBuckets(c: CanvasRenderingContext2D, queues: number[][], r: number, g: number, b: number) {
	for (let i = 0; i < ALPHA_BUCKETS; i++) {
		const q = queues[i];
		if (q.length === 0) continue;
		c.beginPath();
		for (let k = 0; k < q.length; k += 3) {
			const x = q[k];
			const y = q[k + 1];
			const rad = q[k + 2];
			c.moveTo(x + rad, y);
			c.arc(x, y, rad, 0, Math.PI * 2);
		}
		c.fillStyle = `rgba(${r},${g},${b},${(i + 0.5) / ALPHA_BUCKETS})`;
		c.fill();
		q.length = 0;
	}
}

export default function DotGrid() {
	const canvasRef = useRef<HTMLCanvasElement>(null);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		// The effect now ALWAYS runs. dotGridSupported() no longer disables it — it only picks
		// the default pointer SOURCE: touch-only devices have no mouse, so they start in
		// autonomous "auto" mode; mouse devices start in "pointer" mode and only fall back to
		// auto on blur / mouse-leave. This is a device-capability test, NOT a width breakpoint —
		// a desktop window resized to phone size keeps full mouse behavior. Do not swap it for a
		// width media query. Under reduced-motion we keep the fluid blob + wake but disable the
		// dot displacement (push) AND the autonomous bounce — the blob then only moves to follow
		// a real pointer / touch.
		const touchOnly = !dotGridSupported();
		const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

		let lite = false;
		let dpr = 1; // owned by sizeCanvas()
		const blurSprite = createBlurSprites();
		let dots: Dot[] = []; // row-major, `cols` per row
		let cols = 0;
		let lastSpacing = 0; // owned by buildGrid(); the spacing-rebuild subscriber reads it
		const followers: Follower[] = Array.from({ length: FOLLOWER_COUNT }, () => ({ x: -9999, y: -9999 }));
		const mouse = { x: -9999, y: -9999 };
		// Per-frame draw queues, one per opacity level: flat [x, y, r, x, y, r, ...].
		// Reused every frame (length reset) so the loop allocates nothing.
		const buckets: number[][] = Array.from({ length: ALPHA_BUCKETS }, () => []);
		const blurBuckets: number[][] = Array.from({ length: ALPHA_BUCKETS }, () => []);

		// Tall/portrait screens read better with vertical-dominant blob motion. Recomputed per
		// use (not cached) so a device rotation is respected on the next seed / bounce.
		const isPortrait = () => window.innerHeight > window.innerWidth;

		// Pointer-source state. `mode` selects what drives `mouse` each frame; `auto` is the
		// virtual pointer integrated by the bounce motion; touch* tracks an active finger.
		let mode: "pointer" | "auto" = touchOnly ? "auto" : "pointer";
		let auto: AutoState = createAutoState(window.innerWidth / 2, window.innerHeight / 2, isPortrait());
		let touchActive = false;
		const touchPoint = { x: 0, y: 0 };

		const buildGrid = () => {
			dots = [];
			const { spacing } = getParams();
			lastSpacing = spacing;
			for (let y = spacing * 0.5; y < window.innerHeight; y += spacing) {
				for (let x = spacing * 0.5; x < window.innerWidth; x += spacing) {
					dots.push({ x, y, a: 0, m: 0, mt: 0 });
				}
			}
			cols = Math.max(0, Math.ceil((window.innerWidth - spacing * 0.5) / spacing));
			textDirty = true;
		};

		// --- Text mask ---------------------------------------------------------------------
		// Flat [left, top, right, bottom, ...] viewport rects of visible text line boxes.
		const textRects: number[] = [];
		let textDirty = true;
		const range = document.createRange();
		const measureText = () => {
			textRects.length = 0;
			const vw = window.innerWidth;
			const vh = window.innerHeight;
			const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
				acceptNode: (n) => {
					if (!n.nodeValue || !n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
					const el = n.parentElement;
					if (!el || el.closest(TEXT_IGNORE)) return NodeFilter.FILTER_REJECT;
					return NodeFilter.FILTER_ACCEPT;
				},
			});
			for (let n = walker.nextNode(); n; n = walker.nextNode()) {
				range.selectNodeContents(n);
				const rects = range.getClientRects();
				for (let i = 0; i < rects.length; i++) {
					const r = rects[i];
					if (r.width < 1 || r.height < 1) continue;
					if (r.right < -TEXT_FEATHER || r.left > vw + TEXT_FEATHER || r.bottom < -TEXT_FEATHER || r.top > vh + TEXT_FEATHER) continue;
					const inset = r.height * TEXT_LINE_INSET;
					textRects.push(r.left, r.top + inset, r.right, r.bottom - inset);
				}
			}
			// Visit only the dots around each rect (the grid is regular, so their rows and
			// columns follow from the spacing) instead of testing every dot against every rect.
			for (const d of dots) d.mt = 0;
			const rows = cols ? dots.length / cols : 0;
			const toIndex = (v: number) => v / lastSpacing - 0.5;
			for (let k = 0; k < textRects.length; k += 4) {
				const [left, top, right, bottom] = [textRects[k], textRects[k + 1], textRects[k + 2], textRects[k + 3]];
				const c0 = Math.max(0, Math.ceil(toIndex(left - TEXT_FEATHER)));
				const c1 = Math.min(cols - 1, Math.floor(toIndex(right + TEXT_FEATHER)));
				const r0 = Math.max(0, Math.ceil(toIndex(top - TEXT_FEATHER)));
				const r1 = Math.min(rows - 1, Math.floor(toIndex(bottom + TEXT_FEATHER)));
				for (let row = r0; row <= r1; row++) {
					for (let col = c0; col <= c1; col++) {
						const d = dots[row * cols + col];
						const dx = Math.max(left - d.x, 0, d.x - right);
						const dy = Math.max(top - d.y, 0, d.y - bottom);
						d.mt = Math.max(d.mt, 1 - smoothstep(Math.hypot(dx, dy) / TEXT_FEATHER));
					}
				}
			}
		};
		const markTextDirty = () => {
			textDirty = true;
		};

		const sizeCanvas = () => {
			dpr = lite ? LITE_DPR : Math.min(window.devicePixelRatio || 1, MAX_DPR);
			canvas.width = Math.floor(window.innerWidth * dpr);
			canvas.height = Math.floor(window.innerHeight * dpr);
			canvas.style.width = `${window.innerWidth}px`;
			canvas.style.height = `${window.innerHeight}px`;
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		};
		const resize = () => {
			sizeCanvas();
			buildGrid();
		};

		// --- Pointer-source event handlers -------------------------------------------------
		const onMouseMove = (e: MouseEvent) => {
			mouse.x = e.clientX;
			mouse.y = e.clientY;
			mode = "pointer"; // a real mouse reclaims control from the autonomous blob
		};
		// Desktop: when focus/pointer leaves, hand off to the autonomous blob, seeded at the
		// blob's CURRENT position so it continues smoothly instead of teleporting.
		const enterAuto = () => {
			// Mobile is always auto; and once in auto, repeated blur/leave events must NOT
			// re-seed (else the blob would jump on every focus change) — let it keep bouncing.
			if (touchOnly || mode === "auto") return;
			const lastX = followers[0].x < -9000 ? window.innerWidth / 2 : followers[0].x;
			const lastY = followers[0].y < -9000 ? window.innerHeight / 2 : followers[0].y;
			auto = createAutoState(lastX, lastY, isPortrait());
			mode = "auto";
		};
		const onMouseLeave = () => enterAuto();
		const onBlur = () => enterAuto();
		// Mobile: read touch coordinates only (passive, never preventDefault) so scrolling and
		// taps are unaffected. While a finger is down the blob eases toward it; on release it
		// resumes its autonomous bounce.
		const onTouch = (e: TouchEvent) => {
			const tch = e.touches[0];
			if (!tch) return;
			touchActive = true;
			touchPoint.x = tch.clientX;
			touchPoint.y = tch.clientY;
		};
		const onTouchEnd = () => {
			touchActive = false;
		};

		const ripples: Ripple[] = [];
		// Per-frame ripple state, flat [x, y, radius, amplitude, ...] for the live ripples.
		const rippleFrame: number[] = [];
		const onPointerDown = (e: PointerEvent) => {
			if (reduceMotion) return;
			if (ripples.length >= RIPPLE_MAX) ripples.shift();
			ripples.push({ x: e.clientX, y: e.clientY, t0: performance.now() * 0.001 });
		};
		const wavePhase = new Float64Array(WAVE_TRAINS.length);
		const waveCos = new Float64Array(WAVE_TRAINS.length);
		const waveSin = new Float64Array(WAVE_TRAINS.length);
		const waveBendT = new Float64Array(WAVE_TRAINS.length);

		let rafId = 0;

		let lastDraw = 0;
		const monitorFrame = createFrameMonitor(() => {
			lite = true;
			sizeCanvas();
		});
		const frame = (ts: number) => {
			monitorFrame(ts);
			const sinceDraw = ts - lastDraw;
			if (sinceDraw < (lite ? LITE_FRAME_MS : MIN_FRAME_MS)) {
				rafId = requestAnimationFrame(frame);
				return;
			}
			const firstDraw = lastDraw === 0;
			lastDraw = ts;
			// Exactly 1 at 60Hz and above.
			const steps = firstDraw ? 1 : Math.min(MAX_STEPS, Math.max(1, Math.round(sinceDraw / STEP_MS)));
			const t = ts * 0.001;
			const p = getParams();
			const isDark = document.body.classList.contains("dark");
			const color = isDark ? p.colorDark : p.colorLight;
			const baseOpacity = isDark ? p.baseOpacity : p.baseOpacityLight;

			ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
			// Re-measure text at most once per frame (scroll / resize / periodic tick set the flag).
			if (textDirty) {
				textDirty = false;
				measureText();
			}

			// Resolve the active pointer source into `mouse` (the head target). In "pointer"
			// mode `mouse` is already maintained by onMouseMove, so nothing to do here.
			if (mode === "auto") {
				for (let step = 0; step < steps; step++) {
					if (touchActive) {
						// Ease toward the finger, then steer the autonomous velocity to match the
						// direction of THAT movement. So when the finger lifts, the blob resumes
						// traveling the way it was just pulled — tap below a rising blob and it
						// continues downward, instead of snapping back to its old upward heading.
						const px = auto.x;
						const py = auto.y;
						auto.x += (touchPoint.x - auto.x) * TOUCH_EASE;
						auto.y += (touchPoint.y - auto.y) * TOUCH_EASE;
						const dx = auto.x - px;
						const dy = auto.y - py;
						const d = Math.hypot(dx, dy);
						if (d > 0.05) {
							// Once the blob is nearly on the finger the delta shrinks; below the
							// threshold we keep the last good heading rather than jittering.
							auto.vx = (dx / d) * AUTO_SPEED;
							auto.vy = (dy / d) * AUTO_SPEED;
						}
					} else if (!reduceMotion) {
						// Autonomous slow bounce. (reduced-motion + no touch => hold last position.)
						bounceStep(auto, window.innerWidth, window.innerHeight, isPortrait());
					}
				}
				mouse.x = auto.x;
				mouse.y = auto.y;
			}

			// Initialize the follower chain to the pointer on first real frame.
			if (followers[0].x < -9000) {
				for (const f of followers) {
					f.x = mouse.x;
					f.y = mouse.y;
				}
			}
			// Reduced-motion keeps the full fluid blob + trailing wake, but disables the
			// dot displacement (push) so dots reveal in place instead of flying around.
			const pushAmt = reduceMotion ? 0 : p.push;

			// Head tracks the pointer; each tail follower trails the previous one.
			// Higher wake => smaller tailEase => longer streak when moving fast.
			const tailEase = 0.55 - p.wake * 0.42;
			for (let step = 0; step < steps; step++) {
				followers[0].x += (mouse.x - followers[0].x) * HEAD_EASE;
				followers[0].y += (mouse.y - followers[0].y) * HEAD_EASE;
				for (let i = 1; i < FOLLOWER_COUNT; i++) {
					followers[i].x += (followers[i - 1].x - followers[i].x) * tailEase;
					followers[i].y += (followers[i - 1].y - followers[i].y) * tailEase;
				}
			}
			const fadeEase = steps === 1 ? p.fade : 1 - (1 - p.fade) ** steps;
			const maskEase = steps === 1 ? TEXT_MASK_EASE : 1 - (1 - TEXT_MASK_EASE) ** steps;

			const R = p.radius;
			const reachSq = (R * 1.5) ** 2;
			const head = followers[0];
			const tailFloor = 1 - p.falloff * 0.9;

			// Wave phase offset eases back and forth (sinusoidal, so it slows and reverses
			// smoothly rather than bouncing). Frozen under reduced-motion: a static pattern.
			const waveT = reduceMotion ? 0 : t;
			// Per-train phase and bend offsets for this frame (indexed like WAVE_TRAINS).
			for (let i = 0; i < WAVE_TRAINS.length; i++) {
				const w = WAVE_TRAINS[i];
				wavePhase[i] = w.sweep * Math.sin((waveT * Math.PI * 2) / w.period + w.offset) + w.drift * waveT;
				waveBendT[i] = w.bendSpeed * waveT + w.offset;
				const ang = ((w.deg + w.wobbleDeg * Math.sin(w.wobbleSpeed * waveT + w.offset)) * Math.PI) / 180;
				waveCos[i] = Math.cos(ang);
				waveSin[i] = Math.sin(ang);
			}
			rippleFrame.length = 0;
			for (let i = ripples.length - 1; i >= 0; i--) {
				const age = t - ripples[i].t0;
				if (age > RIPPLE_LIFE_S) {
					ripples.splice(i, 1);
					continue;
				}
				// Fade in over the first ~0.15s so the ring doesn't pop, then decay.
				const amp = Math.min(1, age / 0.15) * Math.exp(-age / RIPPLE_DECAY_S);
				rippleFrame.push(ripples[i].x, ripples[i].y, Math.max(0, age) * RIPPLE_SPEED, amp);
			}

			for (const d of dots) {
				// Soft union over followers: reveal = 1 - prod(1 - f_i).
				let inv = 1;
				for (let i = 0; i < FOLLOWER_COUNT; i++) {
					const f = followers[i];
					const dx = d.x - f.x;
					const dy = d.y - f.y;
					const distSq = dx * dx + dy * dy;
					// Cheap bound: the largest possible ri is R * ~1.36 (head follower,
					// edge noise at +amplitude). Skip atan2/edgeNoise for dots that
					// cannot be inside this follower's blob.
					if (distSq >= reachSq) continue;
					const dist = Math.sqrt(distSq);
					const angle = Math.atan2(dy, dx);
					// Taper radius down the tail so the wake forms a teardrop;
					// modulate by angular noise for the irregular edge.
					const ri = R * (1 - 0.1 * i) * (1 + p.edgeNoise * edgeNoise(angle, t));
					if (dist < ri) {
						inv *= 1 - smoothstep(1 - dist / ri);
					}
				}
				const reveal = 1 - inv;

				// Topographic brightness: peak under the cursor head, dim outward.
				const hx = d.x - head.x;
				const hy = d.y - head.y;
				const distHead = Math.sqrt(hx * hx + hy * hy); // hypot is far slower, and this runs per dot
				const headProx = smoothstep(1 - distHead / R);
				// Click-ripple rings at this dot (summed).
				let ring = 0;
				for (let r = 0; r < rippleFrame.length; r += 4) {
					const off = (Math.hypot(d.x - rippleFrame[r], d.y - rippleFrame[r + 1]) - rippleFrame[r + 2]) / RIPPLE_WIDTH;
					if (off > -3 && off < 3) ring += rippleFrame[r + 3] * Math.exp(-off * off);
				}
				const ringPhase = ring * RIPPLE_PHASE;
				// Wave crest strength at this dot, 0..1: soft union of each train's band and
				// the ripple rings, so bands stay bands and just glow brighter where they cross.
				let waveInv = 1 - Math.min(1, ring * RIPPLE_FIELD);
				for (let i = 0; i < WAVE_TRAINS.length; i++) {
					const w = WAVE_TRAINS[i];
					const u = d.x * waveCos[i] + d.y * waveSin[i]; // along travel
					const v = d.y * waveCos[i] - d.x * waveSin[i]; // along crest
					const bend = w.bendAmp * Math.sin(v * w.bendK + waveBendT[i]);
					const c = 0.5 + 0.5 * Math.cos((u + bend) * w.k - wavePhase[i] + ringPhase);
					waveInv *= 1 - w.weight * smoothstep((c - WAVE_BAND_FLOOR) / (1 - WAVE_BAND_FLOOR));
				}
				const wave = 1 - waveInv;
				// Crests illuminate: resting dots brighten, blob dots brighten further.
				const rest = Math.min(1, baseOpacity * (1 + p.waveAmount * wave));
				const lit = reveal * (tailFloor + (1 - tailFloor) * headProx);
				const target = Math.max(rest, Math.min(1, lit * (1 + p.waveBoost * wave)));

				let ox = 0;
				let oy = 0;
				let grow = 1;
				if (target > 0.01) {
					const headDist = distHead || 0.0001;
					const force = pushAmt * (reveal > baseOpacity ? reveal : 0);
					ox = ((d.x - head.x) / headDist) * force;
					oy = ((d.y - head.y) / headDist) * force;
					grow = 1 + (p.grow - 1) * target + reveal * p.waveBoost * wave * 0.6;
				}

				// Ease toward target for the trailing fade.
				d.a += (target - d.a) * fadeEase;
				d.m += (d.mt - d.m) * maskEase;
				if (d.a < 0.002) continue;

				const px = d.x + ox;
				const py = d.y + oy;
				const pr = Math.max(0, DOT_BASE_RADIUS * grow);
				// Only lit (blob) dots blur: resting dots stay crisp, and the blur fades in as a
				// dot brightens above the resting level, so the transition has no hard edge.
				const blurMix = d.m * smoothstep((d.a - baseOpacity) / TEXT_LIT_RAMP);
				const sharpA = d.a * (1 - blurMix);
				const blurA = d.a * blurMix * TEXT_BLUR_DIM;

				// Queue into opacity buckets; drawn in batches below.
				if (sharpA >= 0.002) buckets[Math.min(ALPHA_BUCKETS - 1, (sharpA * ALPHA_BUCKETS) | 0)].push(px, py, pr);
				if (blurA >= 0.002) blurBuckets[Math.min(ALPHA_BUCKETS - 1, (blurA * ALPHA_BUCKETS) | 0)].push(px, py, pr);
			}

			drawBuckets(ctx, buckets, color[0], color[1], color[2]);
			for (let i = 0; i < ALPHA_BUCKETS; i++) {
				const q = blurBuckets[i];
				if (q.length === 0) continue;
				ctx.globalAlpha = (i + 0.5) / ALPHA_BUCKETS;
				for (let k = 0; k < q.length; k += 3) {
					const sprite = blurSprite(q[k + 2], dpr, color);
					if (sprite) ctx.drawImage(sprite.image, q[k] - sprite.half, q[k + 1] - sprite.half, sprite.half * 2, sprite.half * 2);
				}
				q.length = 0;
			}
			ctx.globalAlpha = 1;

			rafId = requestAnimationFrame(frame);
		};

		const start = () => {
			if (!rafId) rafId = requestAnimationFrame(frame);
		};
		const stop = () => {
			if (rafId) {
				cancelAnimationFrame(rafId);
				rafId = 0;
			}
		};
		const onVisibility = () => {
			if (document.hidden) stop();
			else start();
		};

		resize();
		// Touch-only devices get passive touch listeners; mouse devices get the pointer +
		// blur/leave handoff listeners. Splitting by device keeps each platform's input model
		// clean and avoids attaching mouse handlers on phones (and vice versa).
		if (touchOnly) {
			window.addEventListener("touchstart", onTouch, { passive: true });
			window.addEventListener("touchmove", onTouch, { passive: true });
			window.addEventListener("touchend", onTouchEnd, { passive: true });
			window.addEventListener("touchcancel", onTouchEnd, { passive: true });
		} else {
			window.addEventListener("mousemove", onMouseMove);
			document.documentElement.addEventListener("mouseleave", onMouseLeave);
			window.addEventListener("blur", onBlur);
		}
		window.addEventListener("pointerdown", onPointerDown, { passive: true });
		window.addEventListener("resize", resize);
		window.addEventListener("scroll", markTextDirty, { passive: true, capture: true });
		const textTimer = window.setInterval(markTextDirty, TEXT_MEASURE_MS);
		document.addEventListener("visibilitychange", onVisibility);
		start();

		// Live spacing changes (from DotControls) need a grid rebuild; every other param is
		// read per frame by the draw loop. subscribe() fires on each setParams().
		const unsubscribe = subscribe(() => {
			if (getParams().spacing !== lastSpacing) buildGrid();
		});

		// Dev-only console bridge for tuning the params the DotControls panel doesn't
		// surface (push / fade / falloff / colors), e.g. window.dotGrid.setParams({ push: 0 }).
		// TODO(dotgrid-advanced-controls): a panel "advanced" section could replace this —
		// anchor: components/DotGrid/dotGridStore.ts
		if (process.env.NODE_ENV !== "production") {
			(window as unknown as { dotGrid?: unknown }).dotGrid = { getParams, setParams };
		}

		return () => {
			stop();
			unsubscribe();
			if (touchOnly) {
				window.removeEventListener("touchstart", onTouch);
				window.removeEventListener("touchmove", onTouch);
				window.removeEventListener("touchend", onTouchEnd);
				window.removeEventListener("touchcancel", onTouchEnd);
			} else {
				window.removeEventListener("mousemove", onMouseMove);
				document.documentElement.removeEventListener("mouseleave", onMouseLeave);
				window.removeEventListener("blur", onBlur);
			}
			window.removeEventListener("pointerdown", onPointerDown);
			window.removeEventListener("resize", resize);
			window.removeEventListener("scroll", markTextDirty, { capture: true });
			window.clearInterval(textTimer);
			document.removeEventListener("visibilitychange", onVisibility);
			if (process.env.NODE_ENV !== "production") {
				delete (window as unknown as { dotGrid?: unknown }).dotGrid;
			}
		};
	}, []);

	return <canvas ref={canvasRef} className={styles.dotCanvas} aria-hidden="true" />;
}
