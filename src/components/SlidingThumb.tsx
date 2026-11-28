"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";
import { Spring } from "@/lib/motion";

/**
 * A selection indicator that slides from the old choice to the new one on a
 * spring, instead of the highlight blinking from one button to another. Tap
 * again mid-slide and it turns around from where it is.
 *
 * Usage: give the group `position: relative`, render
 * `<span ref={thumbRef} aria-hidden className="thumb ..." />` inside it, and
 * mark the selected child with `data-selected="true"`.
 */
export function useSlidingThumb(groupRef: RefObject<HTMLElement | null>, selectedKey: string | null) {
  const thumbRef = useRef<HTMLSpanElement>(null);
  const measureRef = useRef<(animate: boolean) => void>(() => {});

  useLayoutEffect(() => {
    const group = groupRef.current;
    const thumb = thumbRef.current;
    if (!group || !thumb) return;
    let placed = false;
    // X and width move on independent springs so neither drags the other.
    const x = new Spring(0, (v) => (thumb.style.transform = `translateX(${v}px)`));
    const w = new Spring(0, (v) => (thumb.style.width = `${v}px`));

    const measure = (animate: boolean) => {
      const el = group.querySelector<HTMLElement>("[data-selected='true']");
      if (!el) {
        thumb.style.opacity = "0";
        placed = false;
        return;
      }
      thumb.style.opacity = "1";
      if (animate && placed) {
        x.to(el.offsetLeft);
        w.to(el.offsetWidth);
      } else {
        x.jump(el.offsetLeft);
        w.jump(el.offsetWidth);
        placed = true;
      }
    };
    measureRef.current = measure;
    measure(false);
    // Layout changes (fonts loading, wrapping, resize) re-place it without motion.
    const ro = new ResizeObserver(() => measure(false));
    ro.observe(group);
    return () => {
      ro.disconnect();
      x.stop();
      w.stop();
    };
  }, [groupRef]);

  useLayoutEffect(() => {
    measureRef.current(true);
  }, [selectedKey]);

  return thumbRef;
}
