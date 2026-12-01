// ─────────────────────────────────────────
//  App.jsx
//  Root component — owns the preloader state
//  and routes between Home, Work, Contact, the
//  case studies, careers (/careers), news (/news) and the pages from /admin.
//
//  When Preloader calls onDone(), we add the
//  `loaded` class to <body>. Almost every
//  entrance animation in GlobalStyles.jsx is
//  written as `body.loaded .some-class{...}`,
//  so that single class flip is what choreographs
//  the nav fading in, the hero headline chars
//  cascading up, the subtitle/buttons sliding
//  in, etc. — no per-component prop threading
//  needed.
//
//  To run:
//    npm create vite@latest nova-site -- --template react
//    cd nova-site
//    cp -r ../nova-components-v2/src/. ./src/
//    npm install
//    npm run dev
//
//  Also add to index.html <head>:
//    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&family=Playfair+Display:ital,wght@0,400;0,700;1,400;1,700&family=Bodoni+Moda:ital,opsz,wght@1,6..96,500;1,6..96,600&display=swap" rel="stylesheet">
//    <script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
// ─────────────────────────────────────────
import { useEffect, useRef, useState } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import GlobalStyles from './styles/GlobalStyles';
import Preloader from './components/Preloader';
import Grain from './components/Grain';
import Cursor from './components/Cursor';
import RouteWipe from './components/RouteWipe';
import WhatsAppButton from './components/WhatsAppButton';
import ProgressBar from './components/ProgressBar';
import Navbar from './components/Navbar';
import Home from './components/Home';
import WorkHub from './components/WorkHub';
import ContactPage from './components/ContactPage';
import Footer from './components/Footer';
import ProjectDetail from './components/ProjectDetail';
import InfoPage from './components/InfoPage';
import CareersPage from './components/CareersPage';
import JobPage from './components/JobPage';
import NewsPage from './components/NewsPage';
import NewsPost from './components/NewsPost';
import NotFound from './components/NotFound';
import ErrorBoundary from './components/ErrorBoundary';
import CookieBanner from './components/CookieBanner';
import { trackPageView } from './lib/plugins';

/** Page content, inside an error boundary that resets on every route change. */
function Pages() {
  const location = useLocation();
  return (
    <ErrorBoundary resetKey={location.pathname}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/work" element={<WorkHub />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/work/:slug" element={<ProjectDetail />} />
        <Route path="/news" element={<NewsPage />} />
        <Route path="/news/:slug" element={<NewsPost />} />
        <Route path="/careers" element={<CareersPage />} />
        <Route path="/careers/apply" element={<JobPage mode="apply" />} />
        <Route path="/careers/:slug" element={<JobPage />} />
        <Route path="/careers/:slug/apply" element={<JobPage mode="apply" />} />
        {/* Pages written in /admin → Pages (/about, /services/brand-identity, …); /work/:slug ranks first */}
        <Route path="/:pageSlug" element={<InfoPage />} />
        <Route path="/:parent/:pageSlug" element={<InfoPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </ErrorBoundary>
  );
}

/** Tells the pixels about each page change (the site never reloads between pages). */
function PluginPageViews() {
  const { pathname, search } = useLocation();
  const last = useRef(pathname + search);
  useEffect(() => {
    const path = pathname + search;
    if (path === last.current) return undefined;
    last.current = path;
    const t = setTimeout(trackPageView, 400); // after the new page has set its title
    return () => clearTimeout(t);
  }, [pathname, search]);
  return null;
}

function HomePage() {
  const location = useLocation();

  // Links like "/#about" (from another page) — scroll to that section once the home layout has mounted.
  useEffect(() => {
    if (!location.hash) return;
    const el = document.querySelector(location.hash);
    el?.scrollIntoView({ behavior: 'smooth' });
  }, [location.hash]);

  return <Home />;
}

export default function App() {
  const [showPreloader, setShowPreloader] = useState(true);

  const handlePreloaderDone = () => {
    document.body.classList.add('loaded');
    // Preloader keeps rendering briefly so its own
    // curtain-lift transition can play out fully.
    setTimeout(() => setShowPreloader(false), 1000);
  };

  return (
    <BrowserRouter>
      <GlobalStyles />

      {showPreloader && <Preloader onDone={handlePreloaderDone} />}

      <a href="#main-content" className="skip-link">Skip to content</a>

      <Grain />
      <Cursor />
      <RouteWipe />
      <WhatsAppButton />
      <ProgressBar />
      <Navbar />

      <main id="main-content">
        <Pages />
      </main>

      <Footer />
      <CookieBanner />
      <PluginPageViews />
    </BrowserRouter>
  );
}
