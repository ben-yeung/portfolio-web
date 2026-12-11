import { useCallback, useSyncExternalStore } from "react";

export type ProjectsView = "carousel" | "grid";

const KEY = "projects-view";
const EVENT = "projects-view-change";
const DEFAULT: ProjectsView = "carousel";
// Fallback for when localStorage is unavailable: the toggle still works for this visit.
let memory: ProjectsView | null = null;

function read(): ProjectsView {
	try {
		return localStorage.getItem(KEY) === "grid" ? "grid" : DEFAULT;
	} catch {
		return memory ?? DEFAULT; // storage blocked (privacy mode etc.)
	}
}

function subscribe(onChange: () => void) {
	window.addEventListener(EVENT, onChange);
	window.addEventListener("storage", onChange); // other tabs
	return () => {
		window.removeEventListener(EVENT, onChange);
		window.removeEventListener("storage", onChange);
	};
}

/**
 * The projects gallery layout, remembered per browser. The server and the first client
 * render always use the carousel (the default), so hydration never mismatches; a saved
 * "grid" choice takes over right after.
 */
export function useProjectsView(): [ProjectsView, (view: ProjectsView) => void] {
	const view = useSyncExternalStore(subscribe, read, () => DEFAULT);
	const setView = useCallback((next: ProjectsView) => {
		memory = next;
		try {
			localStorage.setItem(KEY, next);
		} catch {
			/* not persisted, still switch for this visit */
		}
		window.dispatchEvent(new Event(EVENT));
	}, []);
	return [view, setView];
}
