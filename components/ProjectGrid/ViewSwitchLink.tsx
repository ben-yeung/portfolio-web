"use client";

import { LuGalleryHorizontalEnd, LuLayoutGrid } from "react-icons/lu";
import type { ProjectsView } from "@/hooks/useProjectsView";
import styles from "./ViewSwitchLink.module.css";

interface ViewSwitchLinkProps {
	/** The view this link switches TO. */
	to: ProjectsView;
	count: number;
	onSwitch: (view: ProjectsView) => void;
	/** Element to bring back into view after switching, so the new layout starts at its top. */
	scrollTargetId?: string;
}

/**
 * Text link that flips the projects gallery: "View all N projects" (grid icon) under the carousel,
 * "Back to carousel" (carousel icon) above the grid.
 */
export default function ViewSwitchLink({ to, count, onSwitch, scrollTargetId = "projects" }: ViewSwitchLinkProps) {
	const handleClick = () => {
		onSwitch(to);
		// The two layouts differ a lot in height; without this a reader at the bottom of the
		// carousel would land mid-grid (and vice versa).
		requestAnimationFrame(() => {
			const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
			document.getElementById(scrollTargetId)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
		});
	};

	return (
		<button type="button" className={`${styles.link} ${to === "grid" ? styles.forward : styles.back}`} onClick={handleClick}>
			{to === "grid" ? (
				<>
					<span>View all {count} projects</span>
					<LuLayoutGrid className={styles.icon} aria-hidden="true" />
				</>
			) : (
				<>
					<LuGalleryHorizontalEnd className={styles.icon} aria-hidden="true" />
					<span>Back to carousel</span>
				</>
			)}
		</button>
	);
}
