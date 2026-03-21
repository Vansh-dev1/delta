import { useMemo } from "react";
import { useCivRescue } from "@/components/civrescue/CivRescueProvider";
import { incidentStatusClass, severityClass } from "@/components/civrescue/status";
import { severityLabel } from "@/lib/civrescue";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const incidentStatusLabel = {
  reported: "Reported",
  active: "Active",
  contained: "Contained",
  resolved: "Resolved",
} as const;

const Index = () => {
  const { incidents, volunteers, assignments } = useCivRescue();

  const allIncidents = incidents.data ?? [];
  const allAssignments = assignments.data ?? [];

  const isLoading = incidents.isLoading || volunteers.isLoading || assignments.isLoading;

  const criticalIncidents = allIncidents.filter((item) => item.severity === "critical" && item.status !== "resolved");
  const dispatchedTeams = allAssignments.filter((item) => item.status !== "completed");
  const resolvedIncidents = allIncidents.filter((item) => item.status === "resolved");

  const sortedIncidents = useMemo(
    () =>
      [...allIncidents].sort(
        (a, b) => b.priority_score - a.priority_score || Date.parse(b.created_at) - Date.parse(a.created_at),
      ),
    [allIncidents],
  );

  const kpis = [
    { label: "Total Incidents", value: allIncidents.length },
    { label: "Critical Incidents", value: criticalIncidents.length },
    { label: "Dispatched Teams", value: dispatchedTeams.length },
    { label: "Resolved Incidents", value: resolvedIncidents.length },
  ];

  return (
    <div className="space-y-4">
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

      <section className="grid gap-4">
        <Card className="border-border/80 bg-card/90">
          <CardHeader>
            <CardTitle className="text-xl">All Incidents by Priority</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {incidents.isError && (
              <p className="text-sm text-destructive">Unable to load incidents right now. Live updates will retry automatically.</p>
            )}

            {isLoading && sortedIncidents.length === 0 && (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, index) => (
                  <div key={index} className="rounded-lg border border-border bg-muted/15 p-3">
                    <Skeleton className="mb-2 h-4 w-2/5" />
                    <Skeleton className="mb-3 h-3 w-1/3" />
                    <div className="flex gap-2">
                      <Skeleton className="h-6 w-24 rounded-full" />
                      <Skeleton className="h-6 w-20 rounded-full" />
                      <Skeleton className="h-6 w-16 rounded-full" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {!isLoading && sortedIncidents.length === 0 && (
              <p className="text-sm text-muted-foreground">No incidents reported yet. New incidents will appear here in priority order.</p>
            )}

            {sortedIncidents.map((incident) => (
              <div key={incident.id} className="space-y-3 rounded-lg border border-border bg-muted/15 p-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">{incident.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {incident.district}
                      {incident.incident_code ? ` · ${incident.incident_code}` : ""}
                    </p>
                  </div>
                  <Badge variant="outline">P{incident.priority_score}</Badge>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Badge className={severityClass[incident.severity]}>{severityLabel[incident.severity]}</Badge>
                  <Badge className={incidentStatusClass[incident.status]}>{incidentStatusLabel[incident.status]}</Badge>
                  <Badge variant="outline">{incident.incident_type}</Badge>
                  <Badge variant="outline">{incident.affected_estimate.toLocaleString()} people</Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>
    </div>
  );
};

export default Index;
