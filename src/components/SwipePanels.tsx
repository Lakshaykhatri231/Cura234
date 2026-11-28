"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type PointerEvent, type MouseEvent } from "react";
import { project, rubberband, Spring, SPRING_DEFAULT, SPRING_FLICK, VelocityTracker } from "@/lib/motion";

const DESKTOP = "(min-width: 1024px)";
const SLOP = 10; // px of movement before we decide between a swipe and a scroll

/**
 * Two panels. On phones they sit side by side and the user swipes between
 * them: the panel follows the finger 1:1, a flick carries it to the panel it
 * was heading for, and pulling past either end resists like rubber. On wide
 * screens (lg) both panels show in the existing two-column grid and nothing
 * moves.
 */
export function SwipePanels({
  index,
  onIndexChange,
  onProgress,
  children,
}: {
  index: 0 | 1;
  onIndexChange: (i: 0 | 1) => void;
  /** 0 = first panel, 1 = second; called every frame, for indicators that track the finger */
  onProgress?: (p: number) => void;
  children: [ReactNode, ReactNode];
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const spring = useRef<Spring | null>(null);
  const width = useRef(1);
  const [moving, setMoving] = useState(false);
  const indexRef = useRef(index);
  const progressRef = useRef(onProgress);
  useLayoutEffect(() => {
    indexRef.current = index;
    progressRef.current = onProgress;
  });

  const gesture = useRef<{ x0: number; y0: number; base: number; mode: "pending" | "swipe" } | null>(null);
  const tracker = useRef(new VelocityTracker());
  const suppressClick = useRef(false);

  useLayoutEffect(() => {
    const track = trackRef.current!;
    const s = new Spring(
      0,
      (x) => {
        track.style.transform = `translate3d(${x}px,0,0)`;
        progressRef.current?.(Math.min(1, Math.max(0, -x / width.current)));
      },
      () => setMoving(false),
    );
    spring.current = s;
    // Re-place only when the width really changes (rotation, resize). Height changes
    // happen whenever the off-screen panel expands for a glide and must not cut it short.
    const measure = (force = false) => {
      const w = viewportRef.current?.clientWidth || 1;
      if (!force && w === width.current) return;
      width.current = w;
      if (!gesture.current) s.jump(-indexRef.current * w);
    };
    measure(true);
    const ro = new ResizeObserver(() => measure());
    ro.observe(viewportRef.current!);
    return () => {
      ro.disconnect();
      s.stop();
    };
  }, []);

  // Tapping a tab: glide to that panel from wherever the track is now.
  useEffect(() => {
    const s = spring.current;
    if (!s || gesture.current) return;
    const target = -index * width.current;
    if (Math.abs(s.target - target) > 0.5 || Math.abs(s.value - target) > 0.5) {
      setMoving(true);
      s.to(target, SPRING_DEFAULT);
    }
  }, [index]);

  const isDesktop = () => window.matchMedia(DESKTOP).matches;

  const onPointerDown = useCallback((e: PointerEvent<HTMLDivElement>) => {
    if (isDesktop() || (e.pointerType === "mouse" && e.button !== 0)) return;
    const s = spring.current!;
    // Catch it mid-flight: freeze at the on-screen position, don't let it finish first.
    s.stop();
    gesture.current = { x0: e.clientX, y0: e.clientY, base: s.value, mode: "pending" };
    tracker.current.reset();
    tracker.current.add(e.clientX, e.timeStamp);
  }, []);

  const settle = useCallback((velocity: number) => {
    const s = spring.current!;
    const W = width.current;
    // Choose the panel from where the flick is *going*, not where the finger let go.
    const landing = s.value + project(velocity);
    const next: 0 | 1 = landing < -W / 2 ? 1 : 0;
    setMoving(true);
    s.to(-next * W, { ...(Math.abs(velocity) > 300 ? SPRING_FLICK : SPRING_DEFAULT), velocity });
    if (next !== indexRef.current) onIndexChange(next);
  }, [onIndexChange]);

  // Caught mid-flight but not swiped: carry on to where it was going.
  const resume = useCallback(() => {
    const s = spring.current!;
    if (Math.abs(s.value - s.target) > 0.5) {
      setMoving(true);
      s.to(s.target, SPRING_DEFAULT);
    }
  }, []);

  const onPointerMove = useCallback((e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g) return;
    const dx = e.clientX - g.x0;
    const dy = e.clientY - g.y0;
    if (g.mode === "pending") {
      if (Math.hypot(dx, dy) < SLOP) return;
      if (Math.abs(dy) >= Math.abs(dx)) {
        // A scroll, not a swipe: let the page have it and put the track back.
        gesture.current = null;
        resume();
        return;
      }
      g.mode = "swipe";
      e.currentTarget.setPointerCapture(e.pointerId);
      setMoving(true);
    }
    const W = width.current;
    // 1:1 with the finger, measured from where it grabbed (minus the slop, so nothing jumps).
    const raw = g.base + dx - Math.sign(dx) * SLOP;
    const x = raw > 0 ? rubberband(raw, W) : raw < -W ? -W + rubberband(raw + W, W) : raw;
    spring.current!.jump(x);
    tracker.current.add(e.clientX, e.timeStamp);
  }, [resume]);

  const onPointerEnd = useCallback((e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    gesture.current = null;
    if (!g) return;
    if (g.mode === "swipe") {
      suppressClick.current = true;
      settle(tracker.current.velocity(e.timeStamp));
    } else {
      resume();
    }
  }, [settle, resume]);

  const onClickCapture = useCallback((e: MouseEvent) => {
    // A swipe that ends over a button must not also press it.
    if (suppressClick.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressClick.current = false;
    }
  }, []);

  return (
    <div ref={viewportRef} className="swipe-viewport mt-4">
      <div
        ref={trackRef}
        className="swipe-track"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClickCapture={onClickCapture}
      >
        {children.map((child, i) => (
          <div
            key={i}
            className="swipe-panel"
            // At rest, the off-screen panel takes no height and is hidden from screen readers.
            style={!moving && i !== index ? { visibility: "hidden", height: 0, overflow: "hidden" } : undefined}
          >
            {child}
          </div>
        ))}
      </div>
    </div>
  );
}
