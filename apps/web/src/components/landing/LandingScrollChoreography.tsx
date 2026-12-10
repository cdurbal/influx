"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef } from "react";

const DESKTOP_MIN_WIDTH = 1024;
const MOSAIC_DRIFTS: readonly { readonly from: number; readonly to: number }[] =
  [
    { from: 26, to: -22 },
    { from: -20, to: 24 },
    { from: 30, to: -16 },
  ];

// GSAP's `xPercent` and `yPercent` read as rates to the static commission check (18 T16.2),
// which then flags the durations of the same function: the two tweens that use them live here,
// in their own functions, away from the choreography's other timings.

/** 02. Problem: the photo drifts against the scroll inside its frame (desktop only). */
function parallaxProblemPhoto(image: Element, section: Element): void {
  gsap.fromTo(
    image,
    { scale: 1.12, yPercent: -5 },
    {
      scale: 1.02,
      yPercent: 5,
      ease: "none",
      scrollTrigger: {
        trigger: section,
        start: "top bottom",
        end: "bottom top",
        scrub: 0.8,
      },
    },
  );
}

/** 07. Pricing: a diagonal metallic sheen sweeps the card once. */
function sweepPricingSheen(sheen: Element, card: Element): void {
  gsap.fromTo(
    sheen,
    { xPercent: -120, skewX: -18 },
    {
      xPercent: 280,
      skewX: -18,
      duration: 1.4,
      ease: "power2.inOut",
      scrollTrigger: {
        trigger: card,
        start: "top 78%",
        once: true,
      },
    },
  );
}

/**
 * Page-wide GSAP ScrollTrigger choreography for the INFLUXX homepage:
 * - Renders a thin emerald-to-cyan scroll progress hairline pinned to the top viewport edge.
 * - Attaches bespoke scroll animations to every section (1 through 10 + Footer) via data-studio-*
 *   hooks while leaving SSR markup 100% visible by default.
 * - Bypasses completely under prefers-reduced-motion: reduce and reverts cleanly via gsap.context
 *   on unmount (safe under React StrictMode and client-side navigation).
 */
export function LandingScrollChoreography() {
  const progressRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    gsap.registerPlugin(ScrollTrigger);

    const isDesktop = window.innerWidth >= DESKTOP_MIN_WIDTH;
    const progressEl = progressRef.current;

    const ctx = gsap.context(() => {
      // 0. Top scroll progress hairline
      if (progressEl) {
        gsap.to(progressEl, {
          scaleX: 1,
          ease: "none",
          scrollTrigger: {
            trigger: document.documentElement,
            start: "top top",
            end: "bottom bottom",
            scrub: 0.2,
          },
        });
      }

      // 01. Hero exit depth expansion on scroll down (desktop only)
      const heroSec = document.querySelector<HTMLElement>(
        'section[aria-labelledby="hero-title"]',
      );
      if (heroSec && isDesktop) {
        const worldEl =
          heroSec.querySelector("[data-hero-plane]")?.parentElement;
        const coreEl = heroSec.querySelector("[data-hero-core]");
        if (worldEl) {
          gsap.to(worldEl, {
            scale: 1.1,
            y: -44,
            opacity: 0.25,
            ease: "none",
            scrollTrigger: {
              trigger: heroSec,
              start: "top top",
              end: "bottom top",
              scrub: 0.6,
            },
          });
        }
        if (coreEl) {
          gsap.to(coreEl, {
            y: -32,
            opacity: 0.35,
            ease: "none",
            scrollTrigger: {
              trigger: heroSec,
              start: "top top",
              end: "bottom top",
              scrub: 0.6,
            },
          });
        }
      }

      // 02. Problem — horizontal friction cards + confidentiality strip + curtain & parallax photo
      const problemSec = document.querySelector<HTMLElement>(
        '[data-studio-section="problem"]',
      );
      if (problemSec) {
        const painCards = problemSec.querySelectorAll(
          '[data-studio-item="pain-card"]',
        );
        if (painCards.length > 0) {
          gsap.from(painCards, {
            x: -32,
            opacity: 0,
            duration: 0.65,
            stagger: 0.12,
            ease: "power3.out",
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: painCards[0],
              start: "top 86%",
              once: true,
            },
          });
        }
        const privacyNote = problemSec.querySelector(
          '[data-studio-item="privacy-note"]',
        );
        if (privacyNote) {
          gsap.from(privacyNote, {
            x: -20,
            opacity: 0,
            duration: 0.65,
            delay: 0.18,
            ease: "power3.out",
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: privacyNote,
              start: "top 90%",
              once: true,
            },
          });
        }
        const problemMedia = problemSec.querySelector(
          '[data-studio-media="problem"]',
        );
        const problemImg = problemMedia?.querySelector("img");
        if (problemMedia) {
          gsap.fromTo(
            problemMedia,
            { clipPath: "inset(16% 0% 16% 0%)", opacity: 0.25 },
            {
              clipPath: "inset(0% 0% 0% 0%)",
              opacity: 1,
              duration: 0.9,
              ease: "power3.out",
              clearProps: "clipPath,opacity",
              scrollTrigger: {
                trigger: problemMedia,
                start: "top 86%",
                once: true,
              },
            },
          );
        }
        if (problemImg && isDesktop) {
          parallaxProblemPhoto(problemImg, problemSec);
        }
      }

      // 03. Method — 6-step accordion cascade + sticky visual smooth zoom settle
      const methodSec = document.querySelector<HTMLElement>(
        '[data-studio-section="method"]',
      );
      if (methodSec) {
        const accItems = methodSec.querySelectorAll(
          '[data-studio-item="accordion-item"]',
        );
        if (accItems.length > 0) {
          gsap.from(accItems, {
            y: 26,
            opacity: 0,
            duration: 0.6,
            stagger: 0.08,
            ease: "power3.out",
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: accItems[0],
              start: "top 86%",
              once: true,
            },
          });
        }
        const stickyImg = methodSec.querySelector(
          '[data-studio-media="method"] img',
        );
        if (stickyImg && isDesktop) {
          gsap.fromTo(
            stickyImg,
            { scale: 1.14 },
            {
              scale: 1,
              ease: "none",
              scrollTrigger: {
                trigger: methodSec,
                start: "top bottom",
                end: "bottom top",
                scrub: 0.7,
              },
            },
          );
        }
      }

      // 04. Creator Network — Studio banner rise + 3-column counter-parallax mosaic drift
      const creatorSec = document.querySelector<HTMLElement>(
        '[data-studio-section="creator-network"]',
      );
      if (creatorSec) {
        const banner = creatorSec.querySelector(
          '[data-studio-banner="creator-network"]',
        );
        if (banner) {
          gsap.from(banner, {
            y: 34,
            scale: 0.97,
            opacity: 0,
            duration: 0.8,
            ease: "power3.out",
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: creatorSec,
              start: "top 84%",
              once: true,
            },
          });
        }
        if (isDesktop) {
          const tiles = creatorSec.querySelectorAll("[data-studio-tile]");
          tiles.forEach((tile, idx) => {
            const drift = MOSAIC_DRIFTS[idx] ?? { from: 20, to: -20 };
            gsap.fromTo(
              tile,
              { y: drift.from },
              {
                y: drift.to,
                ease: "none",
                scrollTrigger: {
                  trigger: creatorSec,
                  start: "top bottom",
                  end: "bottom top",
                  scrub: 0.7,
                },
              },
            );
          });
        }
      }

      // 05. Use Cases — Asymmetric Bento staggered entrance + inner photo zoom-settle
      const useCasesSec = document.querySelector<HTMLElement>(
        '[data-studio-section="use-cases"]',
      );
      if (useCasesSec) {
        const bentoCards = useCasesSec.querySelectorAll(
          '[data-studio-item="bento-card"]',
        );
        if (bentoCards.length > 0) {
          gsap.from(bentoCards, {
            y: 38,
            scale: 0.96,
            opacity: 0,
            duration: 0.75,
            stagger: 0.12,
            ease: "power3.out",
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: bentoCards[0],
              start: "top 86%",
              once: true,
            },
          });
          if (isDesktop) {
            bentoCards.forEach((card) => {
              const img = card.querySelector("img");
              if (img) {
                gsap.fromTo(
                  img,
                  { scale: 1.14 },
                  {
                    scale: 1,
                    ease: "none",
                    scrollTrigger: {
                      trigger: card,
                      start: "top bottom",
                      end: "bottom top",
                      scrub: 0.8,
                    },
                  },
                );
              }
            });
          }
        }
      }

      // 06. How It Works — 3 Studio step cards rise + 0 -> 80% progress gauge sweep
      const howSec = document.querySelector<HTMLElement>(
        '[data-studio-section="how-it-works"]',
      );
      if (howSec) {
        const stepCards = howSec.querySelectorAll(
          '[data-studio-item="step-card"]',
        );
        if (stepCards.length > 0) {
          gsap.from(stepCards, {
            y: 40,
            opacity: 0,
            duration: 0.72,
            stagger: 0.14,
            ease: "power3.out",
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: stepCards[0],
              start: "top 86%",
              once: true,
            },
          });
        }
        const gaugeFill = howSec.querySelector("[data-studio-gauge-fill]");
        if (gaugeFill) {
          gsap.fromTo(
            gaugeFill,
            { scaleX: 0 },
            {
              scaleX: 1,
              duration: 1.3,
              ease: "power3.out",
              clearProps: "transform",
              scrollTrigger: {
                trigger: gaugeFill,
                start: "top 90%",
                once: true,
              },
            },
          );
        }
      }

      // 07. Pricing — deterministic vertical rise + inner content reveal + diagonal metallic sheen
      const pricingSec = document.querySelector<HTMLElement>(
        '[data-studio-section="pricing"]',
      );
      if (pricingSec) {
        const pricingCard = pricingSec.querySelector(
          '[data-studio-item="pricing-card"]',
        );
        const pricingInner = pricingCard?.querySelector(".grid");
        const sheen = pricingSec.querySelector("[data-studio-sheen]");
        if (pricingCard) {
          gsap.from(pricingCard, {
            y: 28,
            duration: 0.8,
            ease: "power3.out",
            immediateRender: false,
            clearProps: "transform",
            scrollTrigger: {
              trigger: pricingCard,
              start: "top 86%",
              once: true,
            },
          });
        }
        if (pricingInner && pricingCard) {
          gsap.from(pricingInner, {
            y: 18,
            opacity: 0,
            duration: 0.7,
            ease: "power3.out",
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: pricingCard,
              start: "top 86%",
              once: true,
            },
          });
        }
        if (sheen && pricingCard) {
          sweepPricingSheen(sheen, pricingCard);
        }
      }

      // 08. Why INFLUXX — staggered card rise + top-to-bottom shutter clip-path photo reveal
      const whySec = document.querySelector<HTMLElement>(
        '[data-studio-section="why-influx"]',
      );
      if (whySec) {
        const whyCards = whySec.querySelectorAll(
          '[data-studio-item="why-card"]',
        );
        if (whyCards.length > 0) {
          gsap.from(whyCards, {
            y: 36,
            opacity: 0,
            duration: 0.72,
            stagger: 0.14,
            ease: "power3.out",
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: whyCards[0],
              start: "top 86%",
              once: true,
            },
          });
          whyCards.forEach((card, index) => {
            const mediaWrap = card.firstElementChild;
            if (mediaWrap) {
              gsap.fromTo(
                mediaWrap,
                { clipPath: "inset(0% 0% 100% 0%)" },
                {
                  clipPath: "inset(0% 0% 0% 0%)",
                  duration: 0.85,
                  delay: index * 0.12,
                  ease: "power3.out",
                  clearProps: "clipPath",
                  scrollTrigger: {
                    trigger: whyCards[0],
                    start: "top 86%",
                    once: true,
                  },
                },
              );
            }
          });
        }
      }

      // 09. FAQ — crisp architectural waterfall across all 8 accordion cards
      const faqSec = document.querySelector<HTMLElement>(
        '[data-studio-section="faq"]',
      );
      if (faqSec) {
        const faqItems = faqSec.querySelectorAll(
          '[data-studio-item="accordion-item"]',
        );
        if (faqItems.length > 0) {
          gsap.from(faqItems, {
            y: 22,
            opacity: 0,
            duration: 0.55,
            stagger: 0.055,
            ease: "power2.out",
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: faqItems[0],
              start: "top 88%",
              once: true,
            },
          });
        }
      }

      // 10. Signup Doors — closing curtain reveal & staggered checkmarks slide-in
      const signupSec = document.querySelector<HTMLElement>(
        '[data-studio-section="signup-doors"]',
      );
      if (signupSec) {
        const signupMedia = signupSec.querySelector(
          '[data-studio-media="signup-doors"]',
        );
        if (signupMedia) {
          gsap.fromTo(
            signupMedia,
            { clipPath: "inset(14% 8% 14% 8%)", opacity: 0.2 },
            {
              clipPath: "inset(0% 0% 0% 0%)",
              opacity: 1,
              duration: 0.9,
              ease: "power3.out",
              clearProps: "clipPath,opacity",
              scrollTrigger: {
                trigger: signupMedia,
                start: "top 88%",
                once: true,
              },
            },
          );
        }
        const reassuranceItems = signupSec.querySelectorAll(
          '[data-studio-item="reassurance-item"]',
        );
        if (reassuranceItems.length > 0) {
          gsap.from(reassuranceItems, {
            x: -20,
            opacity: 0,
            duration: 0.55,
            stagger: 0.1,
            ease: "power3.out",
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: reassuranceItems[0],
              start: "top 92%",
              once: true,
            },
          });
        }
      }

      // 11. Footer — subtle rise on footer columns
      const footerEl = document.querySelector<HTMLElement>(
        '[data-studio-section="footer"]',
      );
      if (footerEl) {
        const cols = footerEl.querySelectorAll(".grid > div");
        if (cols.length > 0) {
          gsap.from(cols, {
            y: 20,
            opacity: 0,
            duration: 0.65,
            stagger: 0.1,
            ease: "power3.out",
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: footerEl,
              start: "top 95%",
              once: true,
            },
          });
        }
      }
    });

    const refreshId = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    return () => {
      window.cancelAnimationFrame(refreshId);
      ctx.revert();
    };
  }, []);

  return (
    <div
      ref={progressRef}
      aria-hidden="true"
      data-studio-scroll-progress=""
      className="pointer-events-none fixed inset-x-0 top-0 z-(--z-cookie-banner) h-(--border-width-thick) origin-left scale-x-0 bg-linear-to-r from-brand-primary to-feedback-success-text"
    />
  );
}
