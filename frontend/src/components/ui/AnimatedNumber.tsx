import { useEffect, useRef, useState } from "react";

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** Counts to a new value over about 200ms, so a change is easy to follow. Jumps straight there with reduced motion. */
export function AnimatedNumber({ value, format }: { value: number; format: (n: number) => string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);

  useEffect(() => {
    const start = from.current;
    if (start === value || prefersReducedMotion()) {
      from.current = value;
      setShown(value);
      return;
    }
    // Timed from the first frame, so the clock is the same as the frames'. A start time from
    // performance.now() can be later than the first frame's, which would count backwards for a frame.
    let began: number | undefined;
    let frame = 0;
    const tick = (t: number) => {
      began ??= t;
      const p = Math.min(1, (t - began) / 200);
      const eased = 1 - (1 - p) ** 3;
      const current = Math.round(start + (value - start) * eased);
      from.current = current;
      setShown(current);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <>{format(shown)}</>;
}
