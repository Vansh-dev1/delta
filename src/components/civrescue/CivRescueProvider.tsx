import * as React from "react";
import { useCivRescueData } from "@/hooks/use-civrescue";

type CivRescueContextValue = ReturnType<typeof useCivRescueData>;

const CivRescueContext = React.createContext<CivRescueContextValue | null>(null);

export function CivRescueProvider({ children }: { children: React.ReactNode }) {
  const value = useCivRescueData();
  return <CivRescueContext.Provider value={value}>{children}</CivRescueContext.Provider>;
}

export function useCivRescue() {
  const context = React.useContext(CivRescueContext);
  if (!context) {
    throw new Error("useCivRescue must be used inside CivRescueProvider");
  }
  return context;
}
