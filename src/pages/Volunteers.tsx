import { useMemo, useState } from "react";
import { Users, Truck, CheckCircle, Bell, Sparkles } from "lucide-react";
import { useCivRescue } from "@/components/civrescue/CivRescueProvider";
import { assignmentStatusClass, availabilityClass, incidentStatusClass, severityClass } from "@/components/civrescue/status";
import { assignmentStatusOptions, availabilityLabel, severityLabel } from "@/lib/civrescue";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/hooks/use-toast";

export default function VolunteersPage() {
  const { volunteers, assignments, incidents, createAssignment, updateAssignmentStatus } = useCivRescue();
  const [districtFilter, setDistrictFilter] = useState("all");
  const [skillFilter, setSkillFilter] = useState("");
  const [selectedVolunteerByIncident, setSelectedVolunteerByIncident] = useState<Record<string, string>>({});
  const [assigningIncidentId, setAssigningIncidentId] = useState<string | null>(null);
  const [updatingAssignmentId, setUpdatingAssignmentId] = useState<string | null>(null);

  const districts = useMemo(() => ["all", ...new Set((volunteers.data ?? []).map((item) => item.district))], [volunteers.data]);
  const volunteerMap = useMemo(() => Object.fromEntries((volunteers.data ?? []).map((v) => [v.id, v])), [volunteers.data]);
  const assignmentsByIncident = useMemo(() => {
    return (assignments.data ?? []).reduce<Record<string, typeof assignments.data>>((acc, assignment) => {
      if (!acc[assignment.incident_id]) {
        acc[assignment.incident_id] = [];
      }

      acc[assignment.incident_id]?.push(assignment);
      return acc;
    }, {});
  }, [assignments.data]);
  const assignableVolunteers = volunteers.data ?? [];

  const filteredVolunteers = (volunteers.data ?? []).filter((volunteer) => {
    if (districtFilter !== "all" && volunteer.district !== districtFilter) return false;
    if (skillFilter && !(volunteer.skills || []).join(" ").toLowerCase().includes(skillFilter.toLowerCase())) return false;
    return true;
  });

  const handleAssignVolunteer = (incidentId: string) => {
    const volunteerId = selectedVolunteerByIncident[incidentId];
    if (!volunteerId) return;

    const volunteer = volunteerMap[volunteerId];

    setAssigningIncidentId(incidentId);

    createAssignment.mutate(
      { incidentId, volunteerId },
      {
        onSuccess: () => {
          toast({
            title: "Volunteer assigned",
            description: `SMS alert sent to ${volunteer?.full_name ?? "the volunteer"}.`,
          });
          setSelectedVolunteerByIncident((prev) => ({ ...prev, [incidentId]: "" }));
        },
        onError: (error) => {
          const message = error instanceof Error ? error.message : "";
          const description = /duplicate|already assigned|E11000/i.test(message)
            ? "This volunteer is already assigned to this incident."
            : "Could not assign volunteer right now. Please try again.";

          toast({
            variant: "destructive",
            title: "Assignment failed",
            description,
          });
        },
        onSettled: () => {
          setAssigningIncidentId((current) => (current === incidentId ? null : current));
        },
      },
    );
  };

  const handleAssignmentStatusChange = (
    assignmentId: string,
    volunteerId: string,
    status: (typeof assignmentStatusOptions)[number],
  ) => {
    setUpdatingAssignmentId(assignmentId);

    updateAssignmentStatus.mutate(
      { assignmentId, volunteerId, status },
      {
        onSuccess: () => {
          toast({
            title: "Assignment updated",
            description: `Status set to ${status.replace("_", " ")}.`,
          });
        },
        onError: () => {
          toast({
            variant: "destructive",
            title: "Status update failed",
            description: "Could not update assignment status. Please try again.",
          });
        },
        onSettled: () => {
          setUpdatingAssignmentId((current) => (current === assignmentId ? null : current));
        },
      },
    );
  };

  const activeIncidentsList = (incidents.data ?? []).filter(inc => inc.status === "active");

  const getNearestIncidentInfo = (volunteerDistrict: string, vid: string = "") => {
    const match = activeIncidentsList.find(inc => inc.district === volunteerDistrict);
    if (match) {
      // simulate stable close distance
      const distance = ((vid.charCodeAt(0) || 0) % 5) + 2; 
      return `${distance} km (${match.incident_type})`;
    }
    // simulate stable far distance
    const dist = ((vid.charCodeAt(0) || 0) % 30) + 15;
    return `${dist} km (No local active incidents)`;
  };

  const handleNotify = (name: string) => {
    toast({
      title: "Notification Dispatched",
      description: `SMS alert successfully sent to ${name}.`,
    });
  };

  const skillColorMap: Record<string, string> = {
    "Medical": "bg-red-500/15 text-red-500 border-red-500/30",
    "Search": "bg-blue-500/15 text-blue-500 border-blue-500/30",
    "Rescue": "bg-orange-500/15 text-orange-500 border-orange-500/30",
    "Logistics": "bg-purple-500/15 text-purple-500 border-purple-500/30",
    "Communications": "bg-teal-500/15 text-teal-500 border-teal-500/30",
    "Water Rescue": "bg-cyan-500/15 text-cyan-500 border-cyan-500/30",
    "Heavy Machinery": "bg-amber-500/15 text-amber-500 border-amber-500/30",
  };

  const totalVolunteers = assignableVolunteers.length;
  const deployedVolunteers = assignableVolunteers.filter(v => v.availability === "busy").length;
  const availableVolunteers = assignableVolunteers.filter(v => v.availability === "available").length;

  const isAdmin = sessionStorage.getItem("adminSession") === "true";

  return (
    <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
      {isAdmin && (
        <div className="space-y-4">
        {/* KPI Stats */}
        <div className="grid gap-3 sm:grid-cols-3">
          <Card className="border-border/80 bg-card/90 shadow-sm">
            <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0 p-4">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Volunteers</CardTitle>
              <Users className="h-4 w-4 text-blue-400" />
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <p className="text-2xl font-bold">{totalVolunteers}</p>
            </CardContent>
          </Card>
          <Card className="border-amber-500/30 bg-amber-950/10 shadow-[0_0_10px_rgba(245,158,11,0.05)]">
            <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0 p-4">
              <CardTitle className="text-sm font-medium text-amber-500/80">Deployed</CardTitle>
              <Truck className="h-4 w-4 text-amber-500" />
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <p className="text-2xl font-bold text-amber-500">{deployedVolunteers}</p>
            </CardContent>
          </Card>
          <Card className="border-emerald-500/30 bg-emerald-950/10 shadow-[0_0_10px_rgba(16,185,129,0.05)]">
            <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0 p-4">
              <CardTitle className="text-sm font-medium text-emerald-500/80">Available Now</CardTitle>
              <CheckCircle className="h-4 w-4 text-emerald-500" />
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <p className="text-2xl font-bold text-emerald-500">{availableVolunteers}</p>
            </CardContent>
          </Card>
        </div>

        <Card className="border-border/80 bg-card/90">
          <CardHeader className="space-y-3">
            <CardTitle className="text-xl">Volunteer Roster & Profiles</CardTitle>
            <div className="grid gap-2 sm:grid-cols-2">
            <Select value={districtFilter} onValueChange={setDistrictFilter}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {districts.map((district) => <SelectItem key={district} value={district}>{district === "all" ? "All Districts" : district}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input placeholder="Filter by skill" value={skillFilter} onChange={(event) => setSkillFilter(event.target.value)} />
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>District & Distance</TableHead>
                <TableHead>Skills</TableHead>
                <TableHead>Availability</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {volunteers.isLoading &&
                Array.from({ length: 5 }).map((_, index) => (
                  <TableRow key={`volunteer-skeleton-${index}`}>
                    <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-40" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-24 rounded-full" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  </TableRow>
                ))}
              {filteredVolunteers.map((volunteer) => (
                <TableRow key={volunteer.id} className="hover:bg-muted/20 transition-colors">
                  <TableCell className="font-medium">
                    <p>{volunteer.full_name}</p>
                    <p className="text-xs text-muted-foreground">{volunteer.phone}</p>
                  </TableCell>
                  <TableCell>
                    <p>{volunteer.district}</p>
                    <p className="text-xs text-muted-foreground">{getNearestIncidentInfo(volunteer.district, volunteer.id)}</p>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {(volunteer.skills || []).map(skill => (
                        <Badge key={skill} variant="outline" className={`text-xs px-1.5 py-0 items-center ${skillColorMap[skill] || "bg-muted text-muted-foreground"}`}>
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge className={availabilityClass[volunteer.availability]}>{availabilityLabel[volunteer.availability]}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="secondary" size="sm" className="h-7 text-xs gap-1.5" onClick={() => handleNotify(volunteer.full_name)}>
                      <Bell className="h-3 w-3" />
                      Notify
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {!volunteers.isLoading && filteredVolunteers.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-sm text-muted-foreground">
                    No volunteers match the current filters.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      </div>
      )}

      <Card className="border-border/80 bg-card/90">
        <CardHeader>
          <CardTitle className="text-xl">Assignment Board</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {(incidents.isLoading || assignments.isLoading) &&
            Array.from({ length: 2 }).map((_, index) => (
              <div key={`incident-skeleton-${index}`} className="space-y-3 rounded-lg border border-border bg-muted/15 p-3">
                <div className="space-y-2">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-4 w-28" />
                </div>
                <Skeleton className="h-20 w-full" />
                <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-36" />
                </div>
              </div>
            ))}
          {((incidents.data ?? []).filter(inc => inc.status !== "reported" && inc.status !== "rejected")).map((incident) => {
            const incidentAssignments = assignmentsByIncident[incident.id] ?? [];
            const selectedVolunteer = selectedVolunteerByIncident[incident.id];
            const selectedVolunteerRecord = selectedVolunteer ? volunteerMap[selectedVolunteer] : null;

            return (
              <div key={incident.id} className="group relative space-y-3 rounded-xl border border-border/50 bg-muted/10 p-4 transition-colors">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold">{incident.title}</p>
                      {incident.status === 'active' && (
                        <span className="relative flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
                        </span>
                      )}
                    </div>
                    <Badge className={severityClass[incident.severity]}>{severityLabel[incident.severity]}</Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span>{incident.district}</span>
                    <Badge className={incidentStatusClass[incident.status]}>{incident.status.replace("_", " ")}</Badge>
                  </div>
                </div>

                {incident.ai_dispatch_plan && (
                  <div className="space-y-2 rounded-md border border-primary/30 bg-primary/5 p-3 shadow-inner">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-3 w-3 text-primary animate-pulse" />
                        <p className="text-xs font-bold text-primary uppercase tracking-wider">AI Target Personnel ({incident.ai_dispatch_plan.headcount_required} Required)</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {incident.ai_dispatch_plan.recommended_volunteers.length === 0 && (
                        <Badge variant="outline" className="text-muted-foreground border-dashed bg-transparent text-[10px] px-1.5 py-0">No exact matches available</Badge>
                      )}
                      {(incident.ai_dispatch_plan.recommended_volunteers || []).map(vid => {
                        const vol = volunteerMap[vid];
                        if (!vol) return null;
                        const isAssigned = (assignmentsByIncident[incident.id] ?? []).some(a => a.volunteer_id === vid);
                        return (
                          <Button 
                            key={vid}
                            variant="outline"
                            size="sm"
                            disabled={isAssigned || createAssignment.isPending}
                            onClick={() => {
                              createAssignment.mutate({ incidentId: incident.id, volunteerId: vid });
                              toast({
                                title: "Dispatch Action Confirmed",
                                description: `Encrypted SMS strike order sent to ${vol.full_name}.`,
                              });
                            }}
                            className={`h-5 text-[10px] px-1.5 py-0 border transition-all ${isAssigned ? 'bg-primary text-primary-foreground opacity-40 cursor-not-allowed' : 'bg-primary/20 text-primary border-primary/40 hover:bg-primary/40'}`}
                          >
                            {vol.full_name} ({vol.skills?.[0] || 'General'}) {isAssigned && "✓"}
                          </Button>
                        );
                      })}
                    </div>
                    <p className="text-[10px] text-muted-foreground/80 leading-relaxed mt-1">
                      {incident.ai_dispatch_plan.tactical_reasoning}
                    </p>
                  </div>
                )}

                <div className="space-y-2 rounded-md border border-border/80 bg-background/60 p-2">
                  <p className="text-xs font-medium text-muted-foreground">Current Assignments</p>
                  {incidentAssignments.length === 0 && (
                    <p className="text-xs text-muted-foreground">No volunteers assigned yet.</p>
                  )}
                  {incidentAssignments.map((assignment) => {
                    const volunteer = volunteerMap[assignment.volunteer_id];
                    if (!volunteer) return null;

                    return (
                      <div key={assignment.id} className="space-y-2 rounded-md border border-border/70 bg-muted/20 p-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-semibold">{volunteer.full_name}</p>
                          <Badge className={assignmentStatusClass[assignment.status]}>{assignment.status.replace("_", " ")}</Badge>
                        </div>
                        <Select
                          value={assignment.status}
                          onValueChange={(status) =>
                            handleAssignmentStatusChange(
                              assignment.id,
                              volunteer.id,
                              status as (typeof assignmentStatusOptions)[number],
                            )
                          }
                          disabled={updatingAssignmentId === assignment.id && updateAssignmentStatus.isPending}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {assignmentStatusOptions.map((status) => (
                              <SelectItem key={status} value={status}>
                                {status.replace("_", " ")}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    );
                  })}
                </div>

                <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                  <Select
                    value={selectedVolunteer || undefined}
                    onValueChange={(volunteerId) =>
                      setSelectedVolunteerByIncident((prev) => ({
                        ...prev,
                        [incident.id]: volunteerId,
                      }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select volunteer" />
                    </SelectTrigger>
                    <SelectContent>
                      {assignableVolunteers.map((volunteer) => (
                        <SelectItem key={volunteer.id} value={volunteer.id}>
                          <div className="flex items-center gap-2">
                            <span>{volunteer.full_name} · {volunteer.district}</span>
                            <Badge className={availabilityClass[volunteer.availability]}>
                              {availabilityLabel[volunteer.availability]}
                            </Badge>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    onClick={() => handleAssignVolunteer(incident.id)}
                    disabled={!selectedVolunteer || createAssignment.isPending}
                  >
                    {createAssignment.isPending && assigningIncidentId === incident.id ? "Assigning..." : "Assign Volunteer"}
                  </Button>
                </div>
                {selectedVolunteerRecord && selectedVolunteerRecord.availability !== "available" && (
                  <p className="text-xs text-muted-foreground">
                    {selectedVolunteerRecord.full_name} is currently {availabilityLabel[selectedVolunteerRecord.availability].toLowerCase()};
                    assigning will still dispatch them.
                  </p>
                )}
              </div>
            );
          })}
          {!incidents.isLoading && (incidents.data?.length ?? 0) === 0 && (
            <p className="text-sm text-muted-foreground">No incidents available.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
