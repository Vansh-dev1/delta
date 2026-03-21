import { useMemo, useState } from "react";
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
    if (skillFilter && !volunteer.skills.join(" ").toLowerCase().includes(skillFilter.toLowerCase())) return false;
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

  return (
    <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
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
                <TableHead>District</TableHead>
                <TableHead>Skills</TableHead>
                <TableHead>Availability</TableHead>
                <TableHead>Contact</TableHead>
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
                <TableRow key={volunteer.id}>
                  <TableCell className="font-medium">{volunteer.full_name}</TableCell>
                  <TableCell>{volunteer.district}</TableCell>
                  <TableCell>{volunteer.skills.join(", ")}</TableCell>
                  <TableCell>
                    <Badge className={availabilityClass[volunteer.availability]}>{availabilityLabel[volunteer.availability]}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{volunteer.phone}</TableCell>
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
          {(incidents.data ?? []).map((incident) => {
            const incidentAssignments = assignmentsByIncident[incident.id] ?? [];
            const selectedVolunteer = selectedVolunteerByIncident[incident.id];
            const selectedVolunteerRecord = selectedVolunteer ? volunteerMap[selectedVolunteer] : null;

            return (
              <div key={incident.id} className="space-y-3 rounded-lg border border-border bg-muted/15 p-3">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold">{incident.title}</p>
                    <Badge className={severityClass[incident.severity]}>{severityLabel[incident.severity]}</Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span>{incident.district}</span>
                    <Badge className={incidentStatusClass[incident.status]}>{incident.status.replace("_", " ")}</Badge>
                  </div>
                </div>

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
