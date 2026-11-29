import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { ArrowLeft, LayoutGrid, Menu, Mic, RotateCcw, Users } from 'lucide-react';
import { Avatar, EASE, Logo, Modal, SPRING, Toast } from '../../components/ui';
import { DOCTOR_INFO, useStore } from '../../lib/store';

const NAV = [
  { to: '/app', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/app/patients', label: 'Patients', icon: Users, end: false },
  { to: '/app/consultations/new', label: 'New consultation', icon: Mic, end: false },
];

function DemoPill() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-voice/60 bg-voice-soft/60 px-2 py-[3px] text-[11px] font-semibold uppercase tracking-[0.06em] text-voice-ink" title="All patients, the doctor and the clinic are fictional. Data is stored only in this browser.">
      <span className="size-1.5 rounded-full bg-voice" aria-hidden="true" />Demo data
    </span>
  );
}

export default function AppShell() {
  const loc = useLocation();
  const nav = useNavigate();
  const reset = useStore((s) => s.reset);
  const [confirm, setConfirm] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const activeFor = (to: string, end: boolean) => (end ? loc.pathname === to || loc.pathname === to + '/' : loc.pathname.startsWith(to) && !(to === '/app/patients' && false));
  const isConsult = loc.pathname.startsWith('/app/consultations/') && !loc.pathname.endsWith('/new');

  const doReset = () => {
    reset(); setConfirm(false); setSheet(false);
    setToast('Demo data restored to its original state.');
    nav('/app');
  };

  const footer = (
    <div className="space-y-1">
      <div className="flex items-center gap-3 rounded-xl px-2 py-2">
        <Avatar name={DOCTOR_INFO.name.replace('Dr. ', '')} size={34} />
        <div className="min-w-0">
          <div className="truncate text-[13.5px] font-semibold">{DOCTOR_INFO.name}</div>
          <div className="truncate text-[12px] text-quiet">{DOCTOR_INFO.clinic}</div>
        </div>
      </div>
      <button type="button" onClick={() => setConfirm(true)} className="btn btn-quiet w-full justify-start gap-2.5 text-[13.5px] font-medium"><RotateCcw className="size-4" aria-hidden="true" />Reset demo data</button>
      <Link to="/" className="btn btn-quiet w-full justify-start gap-2.5 text-[13.5px] font-medium"><ArrowLeft className="size-4" aria-hidden="true" />Back to website</Link>
    </div>
  );

  return (
    <div className="min-h-svh lg:grid lg:grid-cols-[244px_minmax(0,1fr)]">
      <a href="#main" className="skip-link">Skip to content</a>

      {/* desktop sidebar */}
      <aside aria-label="Workspace" className="sticky top-0 hidden h-svh flex-col border-r hair bg-sheet/60 px-3 py-5 lg:flex">
        <div className="mb-7 flex items-center justify-between px-2">
          <Link to="/app" aria-label="Cura overview"><Logo /></Link>
        </div>
        <div className="mb-3 px-2"><DemoPill /></div>
        <nav aria-label="Main" className="flex flex-col gap-0.5">
          {NAV.map(({ to, label, icon: Icon, end }) => {
            const on = activeFor(to, end);
            return (
              <NavLink key={to} to={to} end={end} className={`relative flex min-h-10 items-center gap-3 rounded-[10px] px-3 text-[14px] font-semibold transition-colors ${on ? 'text-ink' : 'text-ink-2 hover:text-ink'}`}>
                {on && <motion.span layoutId="nav-hl" transition={SPRING} className="absolute inset-0 rounded-[10px] bg-band" />}
                <Icon className={`relative size-[18px] ${on ? 'text-pine' : 'text-quiet'}`} strokeWidth={1.9} aria-hidden="true" />
                <span className="relative">{label}</span>
              </NavLink>
            );
          })}
        </nav>
        <div className="mt-auto border-t hair pt-3">{footer}</div>
      </aside>

      <div className="min-w-0">
        {/* mobile top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b hair bg-canvas/90 px-4 py-2.5 backdrop-blur-md lg:hidden">
          <Link to="/app" aria-label="Cura overview"><Logo /></Link>
          <div className="flex items-center gap-2">
            <DemoPill />
            <button type="button" className="btn btn-quiet size-10 p-0" aria-label="Open menu" onClick={() => setSheet(true)}><Menu className="size-5" /></button>
          </div>
        </header>

        <main id="main" tabIndex={-1} className={`mx-auto w-full px-4 pb-28 pt-6 outline-none sm:px-6 lg:px-10 lg:pb-16 lg:pt-10 ${isConsult ? 'max-w-[1400px]' : 'max-w-[1240px]'}`}>
          <motion.div key={loc.pathname} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: EASE }}>
            <Outlet />
          </motion.div>
        </main>

        {/* mobile bottom nav */}
        <nav aria-label="Main mobile" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t hair bg-sheet/95 px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-md lg:hidden">
          {NAV.map(({ to, label, icon: Icon, end }) => {
            const on = activeFor(to, end);
            return (
              <NavLink key={to} to={to} end={end} className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg text-[11.5px] font-semibold ${on ? 'text-pine' : 'text-quiet'}`}>
                <Icon className="size-5" strokeWidth={on ? 2.2 : 1.8} aria-hidden="true" />
                {label === 'New consultation' ? 'New' : label}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <Modal open={sheet} onClose={() => setSheet(false)} title="Menu" width={420}>
        {footer}
      </Modal>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Reset demo data?" description="Every patient, consultation and prescription you added or changed in this browser will be replaced by the original fictional data.">
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn btn-secondary" onClick={() => setConfirm(false)}>Keep my changes</button>
          <button type="button" className="btn btn-danger" onClick={doReset}><RotateCcw className="size-4" aria-hidden="true" />Reset demo data</button>
        </div>
      </Modal>
      <Toast message={toast} onDone={() => setToast(null)} />
    </div>
  );
}
