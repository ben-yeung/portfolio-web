"use client";

import ProjectCard, { Project } from "@/components/ProjectCard/ProjectCard";
import styles from "./ProjectGrid.module.css";

interface ProjectGridProps {
	projects: Project[];
}

/**
 * The "view all" alternative to the carousels: every project once, in a responsive grid.
 */
export default function ProjectGrid({ projects }: ProjectGridProps) {
	return (
		<ul className={styles.grid} aria-label="All projects">
			{projects.map((project) => (
				<li key={project.title} className={styles.cell}>
					<ProjectCard project={project} className={styles.gridCard} />
				</li>
			))}
		</ul>
	);
}
