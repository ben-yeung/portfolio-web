"use client";

import { useState, useEffect, useRef, FormEvent } from "react";
import { motion } from "framer-motion";
import { HiSun, HiMoon } from "react-icons/hi";
import { SiReact, SiNextdotjs, SiNodedotjs, SiMongodb, SiJavascript, SiTypescript, SiSelenium } from "react-icons/si";
import { FaRegHand, FaRegHandPointer, FaRegHandBackFist } from "react-icons/fa6";
import { LuTextCursor } from "react-icons/lu";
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

const fadeInUp = {
	initial: { opacity: 0, y: 30 },
	animate: { opacity: 1, y: 0 },
};

const messagePlaceholders = ["Your next big idea...", "Your follow-up question...", "A project proposal...", "Just saying hello...", "Looking to build something..."];

const titles = ["a full-stack developer.", "a foodie.", "a keyboard enthusiast.", "a matcha enjoyer.", "a TFT strategist."];

export default function Home() {
	const [isDark, setIsDark] = useState(true);
	// Tablets and below (≤1024px) — where the desktop two-row carousel collapses — use the
	// single-column swipe carousel instead.
	const isTabletOrBelow = useMediaQuery("(max-width: 1024px)");
	const [projectsView, setProjectsView] = useProjectsView();
	const [currentTitle, setCurrentTitle] = useState(0);
	const [displayedText, setDisplayedText] = useState("");
	const [isTyping, setIsTyping] = useState(true);
	const [hoveredStack, setHoveredStack] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [submitStatus, setSubmitStatus] = useState<"success" | "error" | null>(null);
	const [startTypewriter, setStartTypewriter] = useState(false);
	const cursorRef = useRef<HTMLDivElement>(null);
	const [placeholderIndex, setPlaceholderIndex] = useState(0);
	const [isPlaceholderFading, setIsPlaceholderFading] = useState(false);
	const [isMessageFocused, setIsMessageFocused] = useState(false);

	useEffect(() => {
		document.body.classList.remove("dark", "light");
		document.body.classList.add(isDark ? "dark" : "light");
	}, [isDark]);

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

	useEffect(() => {
		if (submitStatus) {
			const timeout = setTimeout(() => {
				setSubmitStatus(null);
			}, 3000);

			return () => clearTimeout(timeout);
		}
	}, [submitStatus]);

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

	useEffect(() => {
		const cursor = cursorRef.current;
		if (!cursor) return;

		let isClickable = false;
		let isText = false;
		let hidden = true;
		let textCheckQueued = false;
		const lastPoint = { x: 0, y: 0 };

		// Is the pointer over an actual glyph (not just padding or empty space inside a text
		// element)? Resolves the caret under the point, then checks that the character there
		// really covers it. Text inside links / buttons stays the pointer hand.
		const overGlyph = (x: number, y: number): boolean => {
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
			const len = node.nodeValue?.length ?? 0;
			if (len === 0) return false;
			const range = document.createRange();
			// The caret sits between characters; test the ones on either side of it.
			for (const i of [offset, offset - 1]) {
				if (i < 0 || i >= len) continue;
				if (!node.nodeValue![i].trim()) continue;
				range.setStart(node, i);
				range.setEnd(node, i + 1);
				const rects = range.getClientRects();
				for (let k = 0; k < rects.length; k++) {
					const b = rects[k];
					if (x >= b.left - 2 && x <= b.right + 2 && y >= b.top && y <= b.bottom) return true;
				}
			}
			return false;
		};

		const updateText = () => {
			textCheckQueued = false;
			const next = !isClickable && overGlyph(lastPoint.x, lastPoint.y);
			if (next === isText) return;
			isText = next;
			cursor.classList.toggle(styles.cursorText, isText);
		};

		// Position only: a compositor transform, no layout. A DOM cursor always trails the
		// OS cursor by a frame or two, so where the browser offers pointer prediction
		// (Chromium's getPredictedEvents) we draw at the first predicted point to win back
		// some of that latency.
		const handlePointerMove = (e: PointerEvent) => {
			if (e.pointerType !== "mouse") return;
			const predicted = typeof e.getPredictedEvents === "function" ? e.getPredictedEvents()[0] : undefined;
			const p = predicted ?? e;
			cursor.style.transform = `translate3d(${p.clientX}px, ${p.clientY}px, 0)`;
			// Glyph hit-testing is layout reads, so do it at most once per frame.
			lastPoint.x = e.clientX;
			lastPoint.y = e.clientY;
			if (!textCheckQueued) {
				textCheckQueued = true;
				requestAnimationFrame(updateText);
			}
			if (hidden) {
				hidden = false;
				cursor.classList.remove(styles.cursorHidden);
			}
		};

		// Hover state: pointerover fires only when the element under the pointer changes,
		// so the closest() lookups no longer run on every move.
		const handlePointerOver = (e: PointerEvent) => {
			const target = e.target as HTMLElement;
			const clickable = !!(
				target.tagName === "A" ||
				target.tagName === "BUTTON" ||
				target.tagName === "INPUT" ||
				target.tagName === "TEXTAREA" ||
				target.closest("a") ||
				target.closest("button") ||
				target.onclick !== null ||
				target.style.cursor === "pointer"
			);
			isClickable = clickable;
			if (!cursor.classList.contains(styles.cursorClick)) {
				cursor.classList.toggle(styles.cursorHover, clickable);
			}
		};

		const handleMouseDown = () => {
			cursor.classList.add(styles.cursorClick);
			cursor.classList.remove(styles.cursorHover);
		};
		const handleMouseUp = () => {
			cursor.classList.remove(styles.cursorClick);
			cursor.classList.toggle(styles.cursorHover, isClickable);
		};
		const hide = () => {
			hidden = true;
			cursor.classList.add(styles.cursorHidden);
		};
		const handleBlur = hide;
		const handleDocMouseLeave = hide;

		window.addEventListener("pointermove", handlePointerMove, { passive: true });
		window.addEventListener("pointerover", handlePointerOver, { passive: true });
		window.addEventListener("mousedown", handleMouseDown);
		window.addEventListener("mouseup", handleMouseUp);
		window.addEventListener("blur", handleBlur);
		document.documentElement.addEventListener("mouseleave", handleDocMouseLeave);

		return () => {
			window.removeEventListener("pointermove", handlePointerMove);
			window.removeEventListener("pointerover", handlePointerOver);
			window.removeEventListener("mousedown", handleMouseDown);
			window.removeEventListener("mouseup", handleMouseUp);
			window.removeEventListener("blur", handleBlur);
			document.documentElement.removeEventListener("mouseleave", handleDocMouseLeave);
		};
	}, []);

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
			<div ref={cursorRef} className={`${styles.customCursor} ${styles.cursorHidden}`}>
				<div className={styles.cursorInner}>
					<span className={styles.iconDefault}><FaRegHand /></span>
					<span className={styles.iconHover}><FaRegHandPointer /></span>
					<span className={styles.iconClick}><FaRegHandBackFist /></span>
					<span className={styles.iconText}><LuTextCursor /></span>
				</div>
			</div>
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
							{displayedText}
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

						<div className={styles.stackSection}>
							<div className={styles.stackIcons}>
								<div className={styles.stackIcon} onMouseEnter={() => setHoveredStack("React")} onMouseLeave={() => setHoveredStack("")}>
									<SiReact />
								</div>
								<div className={styles.stackIcon} onMouseEnter={() => setHoveredStack("Next.js")} onMouseLeave={() => setHoveredStack("")}>
									<SiNextdotjs />
								</div>
								<div className={styles.stackIcon} onMouseEnter={() => setHoveredStack("Node.js")} onMouseLeave={() => setHoveredStack("")}>
									<SiNodedotjs />
								</div>
								<div className={styles.stackIcon} onMouseEnter={() => setHoveredStack("MongoDB")} onMouseLeave={() => setHoveredStack("")}>
									<SiMongodb />
								</div>
								<div className={styles.stackIcon} onMouseEnter={() => setHoveredStack("JavaScript")} onMouseLeave={() => setHoveredStack("")}>
									<SiJavascript />
								</div>
								<div className={styles.stackIcon} onMouseEnter={() => setHoveredStack("TypeScript")} onMouseLeave={() => setHoveredStack("")}>
									<SiTypescript />
								</div>
								<div className={styles.stackIcon} onMouseEnter={() => setHoveredStack("Selenium")} onMouseLeave={() => setHoveredStack("")}>
									<SiSelenium />
								</div>
							</div>
							<div className={styles.stackLabel}>{hoveredStack}</div>
						</div>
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
