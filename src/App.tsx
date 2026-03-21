import { useEffect, useLayoutEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppShell } from "@/components/civrescue/AppShell";
import { CivRescueProvider } from "@/components/civrescue/CivRescueProvider";
import Index from "./pages/Index.tsx";
import LiveMapPage from "./pages/LiveMap";
import ReportIncidentPage from "./pages/ReportIncident";
import VolunteersPage from "./pages/Volunteers";
import NotFound from "./pages/NotFound.tsx";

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
            <Route element={<AppShell />}>
              <Route path="/" element={<Index />} />
              <Route path="/live-map" element={<LiveMapPage />} />
              <Route path="/report-incident" element={<ReportIncidentPage />} />
              <Route path="/volunteers" element={<VolunteersPage />} />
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
