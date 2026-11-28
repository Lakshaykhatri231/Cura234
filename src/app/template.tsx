import type { ReactNode } from "react";

/**
 * Re-mounted on every navigation (unlike the layout), so each screen arrives
 * with a short rise. The mic dock lives in the layout and never moves, which
 * keeps it the fixed point the eye returns to. CSS only: it never blocks input.
 */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
