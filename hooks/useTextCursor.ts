import { useEffect } from "react";

const CLASS = "overText";

// Is the point over an actual glyph (not just padding or empty space inside a text element)?
// Resolves the caret under the point, then checks that the character there really covers it.
function overGlyph(x: number, y: number): boolean {
	let node: Node | null = null;
	let offset = 0;
	if (typeof document.caretPositionFromPoint === "function") {
		const pos = document.caretPositionFromPoint(x, y);
		node = pos?.offsetNode ?? null;
		offset = pos?.offset ?? 0;
	} else if (typeof document.caretRangeFromPoint === "function") {
		const r = document.caretRangeFromPoint(x, y);
		node = r?.startContainer ?? null;
		offset = r?.startOffset ?? 0;
	}
	if (!node || node.nodeType !== Node.TEXT_NODE) return false;
	const text = node.nodeValue ?? "";
	const range = document.createRange();
	// The caret sits between characters; test the ones on either side of it.
	for (const i of [offset, offset - 1]) {
		if (i < 0 || i >= text.length || !text[i].trim()) continue;
		range.setStart(node, i);
		range.setEnd(node, i + 1);
		for (const b of range.getClientRects()) {
			if (x >= b.left - 2 && x <= b.right + 2 && y >= b.top && y <= b.bottom) return true;
		}
	}
	return false;
}

/**
 * Shows the I-beam cursor only over letters. CSS handles every other cursor state (see the
 * cursor rules in app/globals.css); this just toggles a class on <body>, and only when the
 * answer changes. Text inside links, buttons and fields keeps the pointing hand.
 */
export function useTextCursor(): void {
	useEffect(() => {
		let x = 0;
		let y = 0;
		let target: Element | null = null;
		let rafId = 0;

		const update = () => {
			rafId = 0;
			const isText = !target?.closest("a, button, input, textarea") && overGlyph(x, y);
			document.body.classList.toggle(CLASS, isText);
		};
		const onPointerMove = (e: PointerEvent) => {
			if (e.pointerType !== "mouse") return;
			x = e.clientX;
			y = e.clientY;
			target = e.target instanceof Element ? e.target : null;
			// Glyph hit-testing reads layout, so do it at most once per frame.
			if (!rafId) rafId = requestAnimationFrame(update);
		};

		window.addEventListener("pointermove", onPointerMove, { passive: true });
		return () => {
			window.removeEventListener("pointermove", onPointerMove);
			cancelAnimationFrame(rafId);
			document.body.classList.remove(CLASS);
		};
	}, []);
}
