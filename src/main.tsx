/* Cura motion plan (full table in MOTION.md)
 * On load:  homepage headline rises line by line behind a mask (900 ms, power4-like ease); the speech-to-note
 *           demo starts 700 ms later and loops until paused. Workspace pages fade in 240 ms with a 6 px rise.
 * On scroll: one reveal per homepage section (20% in view, once), hero parallax (Motion useScroll), and the
 *           pinned four-step "How it works" scene (GSAP ScrollTrigger, desktop only).
 * On input: tabs and capability selector (spring highlight), modals (scale + fade, Esc), timeline filter (layout),
 *           mic ring and level bars driven by real microphone data, transcript words, extracted facts,
 *           validation rail, draft-to-approved stamp.
 * Reduced motion: <MotionConfig reducedMotion="user"> keeps opacity and drops travel; GSAP work is created only
 *           inside matchMedia('(prefers-reduced-motion: no-preference)'); loops show their finished state.
 */
import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { MotionConfig } from 'motion/react';
import '@fontsource-variable/hanken-grotesk';
import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/newsreader/opsz-italic.css';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource-variable/noto-sans-devanagari';
import './styles.css';
import { RouteError } from './pages/NotFound';

const Home = lazy(() => import('./pages/home/Home'));
const NotFound = lazy(() => import('./pages/NotFound'));
const AppShell = lazy(() => import('./pages/app/AppShell'));
const Overview = lazy(() => import('./pages/app/Overview'));
const Patients = lazy(() => import('./pages/app/Patients'));
const PatientProfile = lazy(() => import('./pages/app/PatientProfile'));
const NewConsultation = lazy(() => import('./pages/app/NewConsultation'));
const LiveConsultation = lazy(() => import('./pages/app/LiveConsultation'));
const NotesReview = lazy(() => import('./pages/app/NotesReview'));
const PrescriptionReview = lazy(() => import('./pages/app/PrescriptionReview'));
const FinalPrescription = lazy(() => import('./pages/app/FinalPrescription'));

const router = createBrowserRouter([
  { path: '/', element: <Home />, errorElement: <RouteError /> },
  {
    path: '/app',
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Overview /> },
      { path: 'patients', element: <Patients /> },
      { path: 'patients/:id', element: <PatientProfile /> },
      { path: 'consultations/new', element: <NewConsultation /> },
      { path: 'consultations/:id', element: <LiveConsultation /> },
      { path: 'consultations/:id/notes', element: <NotesReview /> },
      { path: 'consultations/:id/prescription', element: <PrescriptionReview /> },
      { path: 'prescriptions/:id', element: <FinalPrescription /> },
      { path: '*', element: <NotFound inApp /> },
    ],
  },
  { path: '*', element: <NotFound /> },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user" transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}>
      <Suspense fallback={<div className="min-h-svh" aria-busy="true" />}>
        <RouterProvider router={router} />
      </Suspense>
    </MotionConfig>
  </StrictMode>,
);

// brief2motion motion state: set once setup is done.
document.documentElement.dataset.motion = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduced' : 'ready';
