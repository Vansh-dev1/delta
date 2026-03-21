import { forwardRef, useMemo } from "react";
import { useCivRescue } from "@/components/civrescue/CivRescueProvider";
import { severityClass } from "@/components/civrescue/status";
import { severityLabel } from "@/lib/civrescue";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const Index = forwardRef<HTMLDivElement>((_, ref) => {
  const { incidents, volunteers, assignments } = useCivRescue();

  const activeIncidents = (incidents.data ?? []).filter((item) => item.status === "active");
  const criticalIncidents = activeIncidents.filter((item) => item.severity === "critical");
  const availableVolunteers = (volunteers.data ?? []).filter((item) => item.availability === "available");
  const ongoingAssignments = (assignments.data ?? []).filter((item) => item.status !== "completed");

  const districtLoad = useMemo(() => {
    const pressure = activeIncidents.reduce<Record<string, number>>((acc, incident) => {
      acc[incident.district] = (acc[incident.district] ?? 0) + incident.priority_score;
      return acc;
    }, {});

    return Object.entries(pressure)
      .map(([district, score]) => ({ district, score }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }, [activeIncidents]);

  const kpis = [
    { label: "Active Incidents", value: activeIncidents.length },
    { label: "Critical Incidents", value: criticalIncidents.length },
    { label: "Volunteers Available", value: availableVolunteers.length },
    { label: "Ongoing Assignments", value: ongoingAssignments.length },
  ];

  return (
    <div ref={ref} className="space-y-4">
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {kpis.map((item) => (
          <Card key={item.label} className="border-border/80 bg-card/90">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">{item.label}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold tracking-tight">{item.value}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <Card className="border-border/80 bg-card/90">
          <CardHeader>
            <CardTitle className="text-xl">Priority Incident Queue</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {activeIncidents.slice(0, 6).map((incident) => (
              <div key={incident.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/15 p-3">
                <div>
                  <p className="text-sm font-semibold">{incident.title}</p>
                  <p className="text-xs text-muted-foreground">{incident.incident_type} · {incident.district}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className={severityClass[incident.severity]}>{severityLabel[incident.severity]}</Badge>
                  <Badge variant="outline">P{incident.priority_score}</Badge>
                </div>
              </div>
            ))}
            {activeIncidents.length === 0 && <p className="text-sm text-muted-foreground">No active incidents in queue.</p>}
          </CardContent>
        </Card>

        <Card className="border-border/80 bg-card/90">
          <CardHeader>
            <CardTitle className="text-xl">District Resource Pressure</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {districtLoad.map((item) => (
              <div key={item.district} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span>{item.district}</span>
                  <span className="text-muted-foreground">{item.score}</span>
                </div>
                <div className="h-2 rounded bg-muted">
                  <div className="h-2 rounded bg-primary" style={{ width: `${Math.min(100, item.score)}%` }} />
                </div>
              </div>
            ))}
            {districtLoad.length === 0 && <p className="text-sm text-muted-foreground">Pressure data will appear as incidents become active.</p>}
          </CardContent>
        </Card>
      </section>
    </div>
  );
});

Index.displayName = "Index";

export default Index;
