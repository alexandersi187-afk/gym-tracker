// GymTracker — App Router
// Design: Neon Forge — dark bg, emerald accent, mobile-first

import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch, useLocation } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { WorkoutProvider } from "./contexts/WorkoutContext";
import { LanguageProvider, useI18n } from "./contexts/LanguageContext";
import { RestTimerProvider } from "./contexts/RestTimerContext";
import { useServiceWorker } from "./hooks/useServiceWorker";
import { checkInactivityReminder, checkGoalDeadlines } from "./lib/notifications";
import { useEffect } from "react";
import BottomNav from "./components/BottomNav";
import AppHeader from "./components/AppHeader";
import RestTimerWidget from "./components/RestTimerWidget";
import Home from "./pages/Home";
import Programs from "./pages/Programs";
import ActiveWorkout from "./pages/ActiveWorkout";
import StartWorkout from "./pages/StartWorkout";
import History from "./pages/History";
import Stats from "./pages/Stats";
import Records from './pages/Records';
import Goals from './pages/Goals';
import Settings from './pages/Settings';
import Calculator from './pages/Calculator';
import HeatMap from './pages/HeatMap';
import OneRM from './pages/OneRM';

// Pages that should NOT show the bottom nav or top header
const FULLSCREEN_ROUTES = ['/workout', '/workout/new', '/workout/start/'];

function AppInit() {
  useServiceWorker();
  const { language } = useI18n();
  useEffect(() => {
    // Check inactivity and goal deadlines on app load (throttled to once/hour)
    const timer = setTimeout(() => {
      checkInactivityReminder(language);
      checkGoalDeadlines(language);
    }, 3000); // Delay 3s after load to not block initial render
    return () => clearTimeout(timer);
  }, [language]);
  return null;
}

function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const isFullscreen = FULLSCREEN_ROUTES.some((r) => location.startsWith(r));

  return (
    <div className="min-h-screen bg-[#0A0C10] max-w-[480px] mx-auto relative">
      {/* Confetti root for PR celebrations */}
      <div id="confetti-root" className="fixed inset-0 pointer-events-none z-[9999]" />
      <style>{`
        @keyframes confettiFall {
          0%   { transform: translateY(-10px) rotate(0deg); opacity: 1; }
          100% { transform: translateY(100vh) rotate(720deg); opacity: 0; }
        }
      `}</style>
      {!isFullscreen && <AppHeader />}
      {children}
      {!isFullscreen && <BottomNav />}
      {/* Global floating rest timer — visible from any screen */}
      <RestTimerWidget />
    </div>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/programs" component={Programs} />
      <Route path="/workout" component={ActiveWorkout} />
      <Route path="/workout/new" component={StartWorkout} />
      <Route path="/workout/start/:templateId" component={StartWorkout} />
      <Route path="/history" component={History} />
      <Route path="/stats" component={Stats} />
      <Route path="/records" component={Records} />
      <Route path="/goals" component={Goals} />
      <Route path="/settings" component={Settings} />
      <Route path="/calculator" component={Calculator} />
      <Route path="/heatmap" component={HeatMap} />
      <Route path="/onerm" component={OneRM} />
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark">
        <LanguageProvider>
          <AppInit />
          <WorkoutProvider>
            <RestTimerProvider>
              <TooltipProvider>
                <Toaster
                  theme="dark"
                  toastOptions={{
                    style: {
                      background: '#141820',
                      border: '1px solid rgba(255,255,255,0.08)',
                      color: '#fff',
                    },
                  }}
                />
                <Layout>
                  <Router />
                </Layout>
              </TooltipProvider>
            </RestTimerProvider>
          </WorkoutProvider>
        </LanguageProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
