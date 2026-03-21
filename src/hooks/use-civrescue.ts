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
  const hotReloadHookAlignmentRef = React.useRef(false);
  const [lastSync, setLastSync] = React.useState<Date | null>(null);

  const incidents = useQuery({
    queryKey: incidentsKey,
    queryFn: async () => {
      const data = await civrescueApi.getIncidents();
      setLastSync(new Date());
      return data as Incident[];
    },
  });

  const volunteers = useQuery({
    queryKey: volunteersKey,
    queryFn: async () => {
      const data = await civrescueApi.getVolunteers();
      return data as Volunteer[];
    },
  });

  const assignments = useQuery({
    queryKey: assignmentsKey,
    queryFn: async () => {
      const data = await civrescueApi.getAssignments();
      return data as Assignment[];
    },
  });

  React.useEffect(() => {
    hotReloadHookAlignmentRef.current = true;

    const channel = supabase
      .channel("civrescue-live")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "civrescue_events" }, () => {
        queryClient.invalidateQueries({ queryKey: incidentsKey });
        queryClient.invalidateQueries({ queryKey: volunteersKey });
        queryClient.invalidateQueries({ queryKey: assignmentsKey });
        setLastSync(new Date());
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  const createIncident = useMutation({
    mutationFn: async (payload: ReportIncidentValues) => civrescueApi.createIncident(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: incidentsKey });
    },
  });

  const createAssignment = useMutation({
    mutationFn: async ({ incidentId, volunteerId, notes }: { incidentId: string; volunteerId: string; notes?: string }) => {
      await civrescueApi.createAssignment({ incidentId, volunteerId, notes });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: assignmentsKey });
      queryClient.invalidateQueries({ queryKey: volunteersKey });
    },
  });

  const updateAssignmentStatus = useMutation({
    mutationFn: async ({
      assignmentId,
      status,
      volunteerId,
    }: {
      assignmentId: string;
      status: Enums<"assignment_status">;
      volunteerId: string;
    }) => {
      await civrescueApi.updateAssignmentStatus({ assignmentId, status, volunteerId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: assignmentsKey });
      queryClient.invalidateQueries({ queryKey: volunteersKey });
    },
  });

  const updateIncidentStatus = useMutation({
    mutationFn: async ({ incidentId, status }: { incidentId: string; status: Enums<"incident_status"> }) => {
      await civrescueApi.updateIncidentStatus({ incidentId, status });
    },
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
