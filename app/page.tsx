"use client";

import { useState, useEffect, FormEvent } from "react";
import { motion } from "framer-motion";
import { HiSun, HiMoon } from "react-icons/hi";
import { SiReact, SiNextdotjs, SiNodedotjs, SiMongodb, SiJavascript, SiTypescript, SiSelenium } from "react-icons/si";
import emailjs from "@emailjs/browser";
import styles from "./page.module.css";
import Navbar from "@/components/NavBar/Navbar";
import Footer from "@/components/Footer/Footer";
import DotGrid from "@/components/DotGrid/DotGrid";
import DotControls from "@/components/DotGrid/DotControls";
import { projects } from "@/data/projects";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import ProjectCarousel from "@/components/ProjectCarousel/ProjectCarousel";
import MobileProjectsCarousel from "@/components/MobileProjectsCarousel/MobileProjectsCarousel";
import ProjectGrid from "@/components/ProjectGrid/ProjectGrid";
import ViewSwitchLink from "@/components/ProjectGrid/ViewSwitchLink";
import { useProjectsView } from "@/hooks/useProjectsView";
import { useTextCursor } from "@/hooks/useTextCursor";

const fadeInUp = {
	initial: { opacity: 0, y: 30 },
	animate: { opacity: 1, y: 0 },
};

const messagePlaceholders = ["Your next big idea...", "Your follow-up question...", "A project proposal...", "Just saying hello...", "Looking to build something..."];

const titles = ["a full-stack developer.", "a foodie.", "a keyboard enthusiast.", "a matcha enjoyer.", "a TFT strategist."];

// The pieces below own the state that changes on its own or on hover. Keeping it out of Home
// means a typed character re-renders one text node, not the page and every project card.

function Typewriter() {
	const [currentTitle, setCurrentTitle] = useState(0);
	const [displayedText, setDisplayedText] = useState("");
	const [isTyping, setIsTyping] = useState(true);
	const [startTypewriter, setStartTypewriter] = useState(false);

	useEffect(() => {
		const typewriterDelay = setTimeout(() => {
			setStartTypewriter(true);
		}, 1200);

		return () => clearTimeout(typewriterDelay);
	}, []);

	useEffect(() => {
		if (!startTypewriter) return;

		let timeout: NodeJS.Timeout;
		const currentFullText = titles[currentTitle];

		if (isTyping) {
			if (displayedText.length < currentFullText.length) {
				timeout = setTimeout(() => {
					setDisplayedText(currentFullText.slice(0, displayedText.length + 1));
				}, 65);
			} else {
				timeout = setTimeout(() => {
					setIsTyping(false);
				}, 2000);
			}
		} else {
			if (displayedText.length > 0) {
				timeout = setTimeout(() => {
					setDisplayedText(displayedText.slice(0, -1));
				}, 50);
			} else {
				setCurrentTitle((prev) => (prev + 1) % titles.length);
				setIsTyping(true);
			}
		}

		return () => clearTimeout(timeout);
	}, [displayedText, isTyping, currentTitle, startTypewriter]);

	return <>{displayedText}</>;
}

const stack = [
	{ name: "React", Icon: SiReact },
	{ name: "Next.js", Icon: SiNextdotjs },
	{ name: "Node.js", Icon: SiNodedotjs },
	{ name: "MongoDB", Icon: SiMongodb },
	{ name: "JavaScript", Icon: SiJavascript },
	{ name: "TypeScript", Icon: SiTypescript },
	{ name: "Selenium", Icon: SiSelenium },
];

function TechStack() {
	const [hoveredStack, setHoveredStack] = useState("");

	return (
		<div className={styles.stackSection}>
			<div className={styles.stackIcons}>
				{stack.map(({ name, Icon }) => (
					<div key={name} className={styles.stackIcon} onMouseEnter={() => setHoveredStack(name)} onMouseLeave={() => setHoveredStack("")}>
						<Icon />
					</div>
				))}
			</div>
			<div className={styles.stackLabel}>{hoveredStack}</div>
		</div>
	);
}

function MessageField() {
	const [placeholderIndex, setPlaceholderIndex] = useState(0);
	const [isPlaceholderFading, setIsPlaceholderFading] = useState(false);
	const [isMessageFocused, setIsMessageFocused] = useState(false);

	useEffect(() => {
		if (isMessageFocused) return;

		let swap: ReturnType<typeof setTimeout>;
		const interval = setInterval(() => {
			setIsPlaceholderFading(true);
			swap = setTimeout(() => {
				setPlaceholderIndex((i) => (i + 1) % messagePlaceholders.length);
				setIsPlaceholderFading(false);
			}, 400);
		}, 3500);

		return () => {
			clearInterval(interval);
			clearTimeout(swap);
		};
	}, [isMessageFocused]);

	return (
		<textarea
			id="message"
			name="message"
			className={`${styles.formTextarea} ${isPlaceholderFading ? styles.placeholderFading : ""}`}
			placeholder={messagePlaceholders[placeholderIndex]}
			onFocus={() => setIsMessageFocused(true)}
			onBlur={() => setIsMessageFocused(false)}
			required
			aria-label="Message"
		/>
	);
}

export default function Home() {
	useTextCursor();
	const [isDark, setIsDark] = useState(true);
	// Tablets and below (≤1024px) — where the desktop two-row carousel collapses — use the
	// single-column swipe carousel instead.
	const isTabletOrBelow = useMediaQuery("(max-width: 1024px)");
	const [projectsView, setProjectsView] = useProjectsView();
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [submitStatus, setSubmitStatus] = useState<"success" | "error" | null>(null);

	useEffect(() => {
		document.body.classList.remove("dark", "light");
		document.body.classList.add(isDark ? "dark" : "light");
	}, [isDark]);

	useEffect(() => {
		if (submitStatus) {
			const timeout = setTimeout(() => {
				setSubmitStatus(null);
			}, 3000);

			return () => clearTimeout(timeout);
		}
	}, [submitStatus]);

	const handleToggleTheme = () => {
		setIsDark(!isDark);
	};

	const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		setIsSubmitting(true);
		setSubmitStatus(null);

		emailjs.sendForm("service_ip5uu5l", "template_3yohaoz", e.currentTarget, "g0K5rR910iY-3ohtl").then(
			(result) => {
				setSubmitStatus("success");
				setIsSubmitting(false);
				(e.target as HTMLFormElement).reset();
			},
			(error) => {
				console.log(error.text);
				setSubmitStatus("error");
				setIsSubmitting(false);
			},
		);
	};

	return (
		<div className={styles.container}>
			<DotGrid />
			<DotControls />
			<Navbar />

			<motion.button className={`${styles.themeToggle} themeToggle`} onClick={handleToggleTheme} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} aria-label="Toggle Theme">
				{isDark ? <HiSun /> : <HiMoon />}
			</motion.button>

			<motion.section id="home" className={styles.heroSection}>
				<div className={styles.heroContent}>
					<motion.p className={styles.heroGreeting} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.2, ease: "easeOut" }}>
						Hey, I'm
					</motion.p>
					<motion.h1 className={styles.heroName} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.5, ease: "easeOut" }}>
						Ben Yeung
					</motion.h1>
					<motion.div className={styles.rotatingTitleContainer} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.8, ease: "easeOut" }}>
						<h2 className={styles.rotatingTitle}>
							<Typewriter />
							<span className={styles.cursor}>|</span>
						</h2>
					</motion.div>
				</div>
			</motion.section>

			<motion.section id="about" className={styles.aboutSection} initial="initial" whileInView="animate" viewport={{ once: true, amount: 0.3 }}>
				<div className={styles.aboutContainer}>
					<motion.div className={styles.aboutImageWrapper} variants={fadeInUp} transition={{ duration: 0.8 }}>
						<div className={styles.aboutImage}>
							<img src="/assets/about.jpg" alt="Ben Yeung" />
						</div>
					</motion.div>

					<motion.div className={styles.aboutContent} variants={fadeInUp} transition={{ duration: 0.8, delay: 0.2 }}>
						<h2 className={styles.aboutTitle}>About Me</h2>
						<div className={styles.aboutBio}>
							<p>I'm a full-stack developer building streamlined user experiences in web2 and web3.</p>
							<p>
								UC Berkeley alum with a degree in CS. <br /> -- Go Bears! 🐻
							</p>
							<p>I love building mechanical keyboards and smaller form factor PCs whenever I can.</p>
							<p className={styles.dailyDriver}>
								Daily Driver :{" "}
								<a href="https://www.youtube.com/watch?v=SQCjNIBbNfs" target="_blank" rel="noopener noreferrer" className={styles.link}>
									Mode Sonnet w/ Gazzew Boba U4Tx Switches
								</a>
							</p>
						</div>

						<TechStack />
					</motion.div>
				</div>
			</motion.section>

			<section id="projects" className={styles.projectsSection}>
				<div className={styles.projectsContainer}>
					<motion.h2 className={styles.projectsTitle} variants={fadeInUp} initial="initial" whileInView="animate" viewport={{ once: true, amount: 0.6 }} transition={{ duration: 0.8 }}>
						Projects
					</motion.h2>

					{projectsView === "grid" ? (
						<>
							<ViewSwitchLink to="carousel" count={projects.length} onSwitch={setProjectsView} />
							<ProjectGrid projects={projects} />
						</>
					) : (
						<>
							{isTabletOrBelow ? <MobileProjectsCarousel projects={projects} /> : <ProjectCarousel projects={projects} />}
							<ViewSwitchLink to="grid" count={projects.length} onSwitch={setProjectsView} />
						</>
					)}
				</div>
			</section>

			<motion.section id="contact" className={styles.contactSection} initial="initial" whileInView="animate" viewport={{ once: true, amount: 0.3 }}>
				<div className={styles.contactContainer}>
					<motion.h2 className={styles.contactTitle} variants={fadeInUp} transition={{ duration: 0.8 }}>
						Let's Talk!
					</motion.h2>
					<motion.p className={styles.contactDescription} variants={fadeInUp} transition={{ duration: 0.8, delay: 0.2 }}>
						Feel free to reach out with any questions or proposals.
					</motion.p>

					<motion.form className={styles.contactForm} onSubmit={handleSubmit} variants={fadeInUp} transition={{ duration: 0.8, delay: 0.4 }}>
						<div className={styles.formGroup}>
							<label htmlFor="email" className={styles.formLabel}>
								Email
							</label>
							<input type="email" id="email" name="email" className={styles.formInput} placeholder="email@example.com" required aria-label="Email address" />
						</div>

						<div className={styles.formGroup}>
							<label htmlFor="message" className={styles.formLabel}>
								Message
							</label>
							<MessageField />
						</div>

						<button type="submit" className={styles.submitButton} disabled={isSubmitting} aria-label="Submit form">
							{isSubmitting ? "Sending..." : "Submit"}
						</button>

						{submitStatus === "success" && <div className={`${styles.statusMessage} ${styles.success}`}>Message sent! I'll get back to you soon.</div>}

						{submitStatus === "error" && <div className={`${styles.statusMessage} ${styles.error}`}>Something went wrong. Please try again.</div>}
					</motion.form>
				</div>
			</motion.section>

			<Footer />
		</div>
	);
}
