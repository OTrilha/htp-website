"use client";

import { useEffect } from "react";

/**
 * The inverse of the live hero: the page opens on a black card framed by
 * white, and the first stretch of scroll grows the card until it fills the
 * screen. The card itself never resizes: the white frame is a mat over it,
 * and this scales the mat's window (--mat-x, --mat-y), a transform the GPU
 * moves without repainting the hero. Also publishes --hero-open on the header
 * so it can ride inside the card while it is framed.
 *
 * Also publishes --art: the blades fade out once the tunnel has zoomed into
 * its dark centre and stay gone, so leaving the hero shows plain black
 * instead of the live hero's rays coming back.
 */
export function HeroOpen() {
  useEffect(() => {
    const hero = document.querySelector<HTMLElement>(".scroll-hero");
    const stage = hero?.querySelector<HTMLElement>(".scroll-hero-stage");
    const mat = hero?.querySelector<HTMLElement>(".hero-mat");
    const header = document.querySelector<HTMLElement>(".site-header");
    if (!hero || !stage || !mat) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let inset = 0;
    let radius = 0;
    let width = 1;
    let height = 1;

    // Sizes change only on resize; reading them per scroll frame would force
    // a style recalc each time.
    const measure = () => {
      const styles = getComputedStyle(hero);
      inset = parseFloat(styles.getPropertyValue("--inset")) || 0;
      radius = parseFloat(styles.getPropertyValue("--mat-radius")) || 0;
      width = mat.clientWidth;
      height = mat.clientHeight;
    };

    const update = () => {
      frame = 0;
      const travelled = -hero.getBoundingClientRect().top;
      const runway = Math.max(1, hero.offsetHeight - stage.offsetHeight);
      // Fully open before the stage un-pins. On phones the runway can be
      // shorter than 0.7 of the screen, and a card still opening as it scrolls
      // away leaves the white stage showing under it.
      const distance = Math.min(window.innerHeight * 0.7, runway * 0.9);
      const raw = motion.matches ? 0 : Math.min(1, Math.max(0, travelled / distance));
      const eased = raw * raw * (3 - 2 * raw);
      header?.style.setProperty("--hero-open", eased.toFixed(4));

      // The window is the mat plus the radius on each side; scale it so its
      // visible edge sits `inset` in from the mat when closed, and its corners
      // fall off screen when open.
      const scale = (size: number) =>
        ((size - 2 * inset * (1 - eased) + 2 * radius * eased) / (size + 2 * radius)).toFixed(5);
      mat.style.setProperty("--mat-x", scale(width));
      mat.style.setProperty("--mat-y", scale(height));
      mat.dataset.ready = "";
      mat.dataset.open = String(eased >= 1);

      const progress = travelled / runway;
      const fade = Math.min(1, Math.max(0, (progress - 0.82) / 0.14));
      hero.style.setProperty("--art", motion.matches ? "1" : (1 - fade * fade * (3 - 2 * fade)).toFixed(4));
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    const onResize = () => {
      measure();
      schedule();
    };

    measure();
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", onResize);
    motion.addEventListener("change", schedule);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", onResize);
      motion.removeEventListener("change", schedule);
      header?.style.removeProperty("--hero-open");
    };
  }, []);

  return null;
}
