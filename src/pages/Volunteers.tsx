import { useMemo, useState } from "react";
import { useCivRescue } from "@/components/civrescue/CivRescueProvider";
import { assignmentStatusClass, availabilityClass, severityClass } from "@/components/civrescue/status";
import { assignmentStatusOptions, availabilityLabel, severityLabel } from "@/lib/civrescue";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function VolunteersPage() {
  const { volunteers, assignments, incidents, updateAssignmentStatus } = useCivRescue();
  const [districtFilter, setDistrictFilter] = useState("all");
  const [skillFilter, setSkillFilter] = useState("");

  const districts = useMemo(() => ["all", ...new Set((volunteers.data ?? []).map((item) => item.district))], [volunteers.data]);
  const volunteerMap = useMemo(() => Object.fromEntries((volunteers.data ?? []).map((v) => [v.id, v])), [volunteers.data]);
  const incidentMap = useMemo(() => Object.fromEntries((incidents.data ?? []).map((i) => [i.id, i])), [incidents.data]);

  const filteredVolunteers = (volunteers.data ?? []).filter((volunteer) => {
    if (districtFilter !== "all" && volunteer.district !== districtFilter) return false;
    if (skillFilter && !volunteer.skills.join(" ").toLowerCase().includes(skillFilter.toLowerCase())) return false;
    return true;
  });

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
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className="border-border/80 bg-card/90">
        <CardHeader>
          <CardTitle className="text-xl">Assignment Board</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {(assignments.data ?? []).map((assignment) => {
            const incident = incidentMap[assignment.incident_id];
            const volunteer = volunteerMap[assignment.volunteer_id];
            if (!incident || !volunteer) return null;

            return (
              <div key={assignment.id} className="space-y-2 rounded-lg border border-border bg-muted/15 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold">{volunteer.full_name}</p>
                  <Badge className={assignmentStatusClass[assignment.status]}>{assignment.status.replace("_", " ")}</Badge>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span>{incident.title}</span>
                  <Badge className={severityClass[incident.severity]}>{severityLabel[incident.severity]}</Badge>
                </div>
                <Select
                  value={assignment.status}
                  onValueChange={(status) =>
                    updateAssignmentStatus.mutate({
                      assignmentId: assignment.id,
                      volunteerId: volunteer.id,
                      status: status as (typeof assignmentStatusOptions)[number],
                    })
                  }
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {assignmentStatusOptions.map((status) => <SelectItem key={status} value={status}>{status.replace("_", " ")}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            );
          })}
          {(assignments.data?.length ?? 0) === 0 && <p className="text-sm text-muted-foreground">No active assignments yet.</p>}
        </CardContent>
      </Card>
    </div>
  );
}
