/**
 * Motion primitives, no dependencies.
 *
 * Everything a user can touch or redirect moves on a spring, because a spring
 * starts from the current on-screen value and keeps its velocity when the
 * target changes. That makes every animation interruptible: tap again or grab
 * it mid-flight and it simply turns around, with no jump and no "brick wall".
 *
 * Springs are described the way Apple's UIKit does: dampingRatio (1 = no
 * overshoot, < 1 = bounce) and response (seconds to reach the target; not a
 * fixed duration).
 */

export interface SpringConfig {
  /** 1 = critically damped (default UI), ~0.8 only after a flick or throw */
  damping?: number;
  /** seconds; lower is snappier */
  response?: number;
}

export const SPRING_DEFAULT: SpringConfig = { damping: 1, response: 0.32 };
export const SPRING_FLICK: SpringConfig = { damping: 0.86, response: 0.34 };

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** A single animated number driven by requestAnimationFrame. */
export class Spring {
  value: number;
  velocity = 0;
  target: number;
  private raf = 0;
  private last = 0;
  private k = 0;
  private c = 0;

  constructor(
    initial: number,
    private onUpdate: (value: number) => void,
    private onRest?: (value: number) => void,
  ) {
    this.value = initial;
    this.target = initial;
    this.configure(SPRING_DEFAULT);
  }

  private configure({ damping = 1, response = 0.32 }: SpringConfig) {
    // mass = 1: stiffness = (2π / response)², damping coefficient = 4π·ζ / response
    this.k = (2 * Math.PI / response) ** 2;
    this.c = (4 * Math.PI * damping) / response;
  }

  /** Animate to target from wherever the value is now. `velocity` (units/s) hands off a gesture. */
  to(target: number, opts: SpringConfig & { velocity?: number } = {}) {
    this.target = target;
    this.configure({ ...SPRING_DEFAULT, ...opts });
    if (opts.velocity !== undefined) this.velocity = opts.velocity;
    if (prefersReducedMotion()) return this.jump(target);
    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.tick);
    }
  }

  /** Set immediately, no motion (first layout, resize, reduced motion, 1:1 drag). */
  jump(value: number) {
    this.stop();
    this.value = this.target = value;
    this.velocity = 0;
    this.onUpdate(value);
  }

  /** Freeze at the current presentation value (used when a finger grabs it). */
  stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  get moving() {
    return this.raf !== 0;
  }

  private tick = (now: number) => {
    // Fixed small sub-steps keep the integration stable on slow frames.
    let dt = Math.min((now - this.last) / 1000, 1 / 20);
    this.last = now;
    const h = 1 / 480;
    while (dt > 0) {
      const step = Math.min(h, dt);
      const a = -this.k * (this.value - this.target) - this.c * this.velocity;
      this.velocity += a * step;
      this.value += this.velocity * step;
      dt -= step;
    }
    if (Math.abs(this.velocity) < 2 && Math.abs(this.value - this.target) < 0.3) {
      this.raf = 0;
      this.value = this.target;
      this.velocity = 0;
      this.onUpdate(this.value);
      this.onRest?.(this.value);
      return;
    }
    this.onUpdate(this.value);
    this.raf = requestAnimationFrame(this.tick);
  };
}

/**
 * Where a flick would come to rest, using the same exponential deceleration
 * as scrolling (Apple's projection function). 0.998 = normal scroll feel.
 */
export function project(velocity: number, decelerationRate = 0.998): number {
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

/** Progressive resistance past an edge: the further you pull, the less it follows. */
export function rubberband(overshoot: number, dimension: number, constant = 0.55): number {
  const sign = Math.sign(overshoot);
  const o = Math.abs(overshoot);
  return (sign * (o * dimension * constant)) / (dimension + constant * o);
}

/** Pointer velocity from a short history of samples (px/s). */
export class VelocityTracker {
  private samples: { x: number; t: number }[] = [];
  reset() {
    this.samples = [];
  }
  add(x: number, t: number) {
    this.samples.push({ x, t });
    // keep ~100 ms of history
    while (this.samples.length > 2 && t - this.samples[0].t > 100) this.samples.shift();
  }
  /** `now` = release time. A finger that stopped before lifting has no velocity, however fast it moved earlier. */
  velocity(now?: number): number {
    if (this.samples.length < 2) return 0;
    const b = this.samples[this.samples.length - 1];
    if (now !== undefined && now - b.t > 60) return 0;
    const a = this.samples[0];
    const dt = b.t - a.t;
    return dt > 0 ? ((b.x - a.x) / dt) * 1000 : 0;
  }
}
