import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Enums, Tables } from "@/integrations/supabase/types";
import { ReportIncidentValues } from "@/lib/civrescue";
import { civrescueApi } from "@/lib/civrescue-api";

type Incident = Tables<"incidents">;
type Volunteer = Tables<"volunteers">;
type Assignment = Tables<"assignments">;

const incidentsKey = ["civrescue", "incidents"];
const volunteersKey = ["civrescue", "volunteers"];
const assignmentsKey = ["civrescue", "assignments"];

export function useCivRescueData() {
  const queryClient = useQueryClient();

  const incidents = useQuery({
    queryKey: incidentsKey,
    queryFn: () => civrescueApi.getIncidents() as Promise<Incident[]>,
  });

  const volunteers = useQuery({
    queryKey: volunteersKey,
    queryFn: () => civrescueApi.getVolunteers() as Promise<Volunteer[]>,
  });

  const assignments = useQuery({
    queryKey: assignmentsKey,
    queryFn: () => civrescueApi.getAssignments() as Promise<Assignment[]>,
  });

  const lastSync = React.useMemo(() => {
    const latest = Math.max(incidents.dataUpdatedAt || 0, volunteers.dataUpdatedAt || 0, assignments.dataUpdatedAt || 0);
    return latest > 0 ? new Date(latest) : null;
  }, [assignments.dataUpdatedAt, incidents.dataUpdatedAt, volunteers.dataUpdatedAt]);

  React.useEffect(() => {
    const channel = supabase
      .channel("civrescue-live")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "civrescue_events" }, () => {
        queryClient.invalidateQueries({ queryKey: incidentsKey });
        queryClient.invalidateQueries({ queryKey: volunteersKey });
        queryClient.invalidateQueries({ queryKey: assignmentsKey });
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);

  const createIncident = useMutation({
    mutationFn: (payload: ReportIncidentValues) => civrescueApi.createIncident(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: incidentsKey });
    },
  });

  const createAssignment = useMutation({
    mutationFn: ({ incidentId, volunteerId, notes }: { incidentId: string; volunteerId: string; notes?: string }) =>
      civrescueApi.createAssignment({ incidentId, volunteerId, notes }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: assignmentsKey });
      queryClient.invalidateQueries({ queryKey: volunteersKey });
    },
  });

  const updateAssignmentStatus = useMutation({
    mutationFn: ({ assignmentId, status, volunteerId }: { assignmentId: string; status: Enums<"assignment_status">; volunteerId: string }) =>
      civrescueApi.updateAssignmentStatus({ assignmentId, status, volunteerId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: assignmentsKey });
      queryClient.invalidateQueries({ queryKey: volunteersKey });
    },
  });

  const updateIncidentStatus = useMutation({
    mutationFn: ({ incidentId, status }: { incidentId: string; status: Enums<"incident_status"> }) =>
      civrescueApi.updateIncidentStatus({ incidentId, status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: incidentsKey });
    },
  });

  return {
    incidents,
    volunteers,
    assignments,
    lastSync,
    createIncident,
    createAssignment,
    updateAssignmentStatus,
    updateIncidentStatus,
  };
}
