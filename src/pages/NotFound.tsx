import { Link, useLocation, useRouteError } from 'react-router';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { EASE, Logo, useTitle } from '../components/ui';

export default function NotFound({ inApp, what }: { inApp?: boolean; what?: 'patient' | 'consultation' | 'prescription' }) {
  const loc = useLocation();
  useTitle('Page not found · Cura');
  const body = (
    <div className={`mx-auto max-w-[640px] ${inApp ? 'py-10' : 'py-24'}`}>
      <svg viewBox="0 0 420 90" className="mb-8 h-[70px] w-full max-w-[360px]" aria-hidden="true">
        <path d="M0 45h80c10 0 14-26 22-26s12 52 20 52 10-34 18-34 8 8 14 8h40" fill="none" stroke="var(--color-voice)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <motion.path d="M194 45h226" fill="none" stroke="var(--color-line-strong)" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 10" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3, duration: 0.6, ease: EASE }} />
      </svg>
      <div className="kicker mb-3">404 · {what ? `${what} not found` : 'Page not found'}</div>
      <h1 className="font-display text-[clamp(2.2rem,1.6rem+2.5vw,3.6rem)] leading-[1.02] tracking-[-0.02em]">This page is not in the record.</h1>
      <p className="mt-4 max-w-[52ch] text-[16px] text-ink-2">
        {what ? `No ${what} matches this address. It may have been removed when demo data was reset.` : 'The address may be mistyped, or the item was removed when demo data was reset.'}
        <span className="mono mt-2 block text-[13px] text-quiet">{loc.pathname}</span>
      </p>
      <div className="mt-8 flex flex-wrap gap-2">
        <Link to="/app" className="btn btn-primary btn-lg">Go to overview<ArrowRight className="arrow size-4" aria-hidden="true" /></Link>
        {what === 'patient' && <Link to="/app/patients" className="btn btn-secondary btn-lg">Open patient directory</Link>}
        <Link to="/" className="btn btn-quiet btn-lg"><ArrowLeft className="size-4" aria-hidden="true" />Back to website</Link>
      </div>
    </div>
  );
  if (inApp) return body;
  return (
    <div className="min-h-svh px-5">
      <a href="#main" className="skip-link">Skip to content</a>
      <header className="mx-auto flex max-w-[1240px] items-center py-5"><Link to="/" aria-label="Cura home"><Logo /></Link></header>
      <main id="main">{body}</main>
    </div>
  );
}

export function RouteError() {
  const err = useRouteError() as { status?: number } | undefined;
  if (err?.status === 404) return <NotFound />;
  return (
    <div className="mx-auto max-w-[640px] px-5 py-24">
      <h1 className="font-display text-4xl">Something went wrong on this screen.</h1>
      <p className="mt-3 text-ink-2">Your demo data is still saved in this browser.</p>
      <div className="mt-6 flex gap-2"><a href="/app" className="btn btn-primary">Reload the workspace</a><a href="/" className="btn btn-secondary">Back to website</a></div>
    </div>
  );
}
