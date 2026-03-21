import { supabase } from "@/integrations/supabase/client";
import { Enums, Tables } from "@/integrations/supabase/types";
import { ReportIncidentValues } from "@/lib/civrescue";

type Incident = Tables<"incidents">;
type Volunteer = Tables<"volunteers">;
type Assignment = Tables<"assignments">;

type Action =
  | "get-incidents"
  | "get-volunteers"
  | "get-assignments"
  | "create-incident"
  | "update-incident-status"
  | "create-assignment"
  | "update-assignment-status";

async function invokeCivRescue<T>(action: Action, payload?: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke("civrescue-api", {
    body: payload ? { action, payload } : { action },
  });

  if (error) throw error;
  if (data?.error) throw new Error(data.error);

  return data?.data as T;
}

export const civrescueApi = {
  getIncidents: () => invokeCivRescue<Incident[]>("get-incidents"),
  getVolunteers: () => invokeCivRescue<Volunteer[]>("get-volunteers"),
  getAssignments: () => invokeCivRescue<Assignment[]>("get-assignments"),
  createIncident: (payload: ReportIncidentValues) => invokeCivRescue<Incident>("create-incident", payload),
  updateIncidentStatus: (payload: { incidentId: string; status: Enums<"incident_status"> }) =>
    invokeCivRescue<void>("update-incident-status", payload),
  createAssignment: (payload: { incidentId: string; volunteerId: string; notes?: string }) =>
    invokeCivRescue<Assignment>("create-assignment", payload),
  updateAssignmentStatus: (payload: {
    assignmentId: string;
    volunteerId: string;
    status: Enums<"assignment_status">;
  }) => invokeCivRescue<void>("update-assignment-status", payload),
};
