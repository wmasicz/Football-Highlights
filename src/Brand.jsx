import React, { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import kick from "./marks/rooney-bicycle-kick.svg?raw";
import graduate from "./marks/graduate.svg?raw";

export default function Brand() {
  const logo = useRef(null);
  useLayoutEffect(() => {
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const root = logo.current;
      const figure = root.querySelector(".brand-mark path");
      const ball = root.querySelector(".brand-mark circle");
      const word = root.querySelector(".brand-text svg");
      const timeline = gsap.timeline();

      function draw(path, start, duration) {
        const length = path.getTotalLength();
        timeline.fromTo(
          path,
          { strokeDasharray: length + " " + length, strokeDashoffset: length },
          { strokeDashoffset: 0, autoRound: false, duration, ease: "power2.inOut" },
          start,
        );
      }

      gsap.set(figure, { stroke: "currentColor", strokeWidth: 7, strokeLinejoin: "round" });
      draw(figure, 0, 0.68);
      for (const path of word.querySelectorAll("path")) {
        const position = path.getBBox().x / word.viewBox.baseVal.width;
        draw(path, 0.1 + position * 0.16, 0.67);
      }
      timeline
        .from(ball, {
          opacity: 0, scale: 0.55, transformOrigin: "50% 50%",
          duration: 0.16, ease: "power2.out",
        }, 0.61)
        .from(figure, { fillOpacity: 0, duration: 0.24, ease: "sine.inOut" }, 0.69)
        .to(figure, { strokeWidth: 0, duration: 0.17 }, 0.79);
    });
    return () => media.revert();
  }, []);
  return (
    <h1 ref={logo} className="brand" aria-label="Football Highlights">
      <span className="brand-mark" aria-hidden="true" dangerouslySetInnerHTML={{ __html: kick }} />
      <span className="brand-text" aria-hidden="true" dangerouslySetInnerHTML={{ __html: graduate }} />
    </h1>
  );
}
