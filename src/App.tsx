import { useEffect, useLayoutEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, useLocation, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppShell } from "@/components/civrescue/AppShell";
import { CivRescueProvider } from "@/components/civrescue/CivRescueProvider";
import Index from "./pages/Index.tsx";
import LiveMapPage from "./pages/LiveMap";
import ReportIncidentPage from "./pages/ReportIncident";
import VolunteersPage from "./pages/Volunteers";
import MissingPersonsPage from "./pages/MissingPersons";
import Login from "./pages/Login";
import NotFound from "./pages/NotFound.tsx";

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const isAdmin = sessionStorage.getItem("adminSession") === "true";
  const isUser = !!sessionStorage.getItem("reporterSession");
  const isAuthenticated = isAdmin || isUser;
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />;
};

const queryClient = new QueryClient();

const ScrollToTop = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }

    return () => {
      if ("scrollRestoration" in window.history) {
        window.history.scrollRestoration = "auto";
      }
    };
  }, []);

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });

    const appScrollRoot = document.querySelector<HTMLElement>(".ops-scroll-root");
    if (appScrollRoot && appScrollRoot.scrollHeight > appScrollRoot.clientHeight) {
      appScrollRoot.scrollTop = 0;
    }
  }, [pathname]);

  return null;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <CivRescueProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <ScrollToTop />
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route element={<AppShell />}>
              <Route path="/report-incident" element={<ReportIncidentPage />} />
              <Route path="/" element={<ProtectedRoute><Index /></ProtectedRoute>} />
              <Route path="/live-map" element={<ProtectedRoute><LiveMapPage /></ProtectedRoute>} />
              <Route path="/volunteers" element={<ProtectedRoute><VolunteersPage /></ProtectedRoute>} />
              <Route path="/missing-persons" element={<ProtectedRoute><MissingPersonsPage /></ProtectedRoute>} />
            </Route>
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </CivRescueProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
