import React, { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import kick from "./marks/rooney-bicycle-kick.svg?raw";

function letters(word) {
  return Array.from(word, (letter, i) => <span key={i}>{letter}</span>);
}

export default function Brand() {
  const logo = useRef(null);
  useLayoutEffect(() => {
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const find = gsap.utils.selector(logo);
      gsap.timeline()
        .from(find("path"), {
          transformOrigin: "55% 60%", rotation: -68, x: -40, y: 80,
          scale: 0.6, opacity: 0, duration: 0.64, ease: "back.out(1.45)",
        })
        .from(find("circle"), {
          x: 118, y: 125, opacity: 0, duration: 0.32, ease: "power2.in",
        }, 0)
        .to(find("circle"), {
          y: -35, duration: 0.17, ease: "power2.out",
        }, 0.32)
        .to(find("circle"), {
          y: 0, duration: 0.28, ease: "bounce.out",
        }, 0.49)
        .from(find(".brand-text span"), {
          yPercent: 110, rotation: 9, opacity: 0,
          duration: 0.46, stagger: 0.029, ease: "power3.out",
        }, 0.28);
    });
    return () => media.revert();
  }, []);
  return (
    <h1 ref={logo} className="brand" aria-label="Football Highlights">
      <span className="brand-mark" aria-hidden="true" dangerouslySetInnerHTML={{ __html: kick }} />
      <span className="brand-text" aria-hidden="true">
        {letters("Football")} <em>{letters("Highlights")}</em>
      </span>
    </h1>
  );
}
