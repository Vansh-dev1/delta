import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Enums, Tables, TablesInsert } from "@/integrations/supabase/types";
import {
  calculatePriorityScore,
  districtCoordinates,
  incidentCode,
  ReportIncidentValues,
  gujaratDistricts,
} from "@/lib/civrescue";

type Incident = Tables<"incidents">;
type Volunteer = Tables<"volunteers">;
type Assignment = Tables<"assignments">;

const incidentsKey = ["civrescue", "incidents"];
const volunteersKey = ["civrescue", "volunteers"];
const assignmentsKey = ["civrescue", "assignments"];

const baselineVolunteers: TablesInsert<"volunteers">[] = [
  { full_name: "Asha Patel", phone: "+91 98765 10001", district: "Ahmedabad", skills: ["Medical", "Search"], availability: "available" },
  { full_name: "Nirav Shah", phone: "+91 98765 10002", district: "Surat", skills: ["Logistics", "Relief"], availability: "busy" },
  { full_name: "Fatima Memon", phone: "+91 98765 10003", district: "Kutch", skills: ["Evacuation", "Field Ops"], availability: "available" },
  { full_name: "Harsh Trivedi", phone: "+91 98765 10004", district: "Vadodara", skills: ["Comms", "Medical"], availability: "offline" },
];

const baselineIncidents: TablesInsert<"incidents">[] = [
  {
    incident_code: "CIV-AH401",
    title: "Urban Flooding Near Sabarmati",
    incident_type: "Flood",
    severity: "high",
    status: "active",
    district: "Ahmedabad",
    latitude: 23.0225,
    longitude: 72.5714,
    affected_estimate: 350,
    priority_score: 62,
    reporter_name: "Control Room",
    reporter_phone: "+91 97979 11111",
    description: "Water level rapidly rising in low-lying blocks.",
    triage_notes: "Pumps requested and shelter prep started.",
  },
  {
    incident_code: "CIV-SR188",
    title: "Industrial Fire Cluster",
    incident_type: "Fire",
    severity: "critical",
    status: "active",
    district: "Surat",
    latitude: 21.1702,
    longitude: 72.8311,
    affected_estimate: 120,
    priority_score: 87,
    reporter_name: "Fire Command",
    reporter_phone: "+91 97979 22222",
    description: "Fire spread across two adjacent units with toxic smoke risk.",
    triage_notes: "Immediate cordon advised with medical standby.",
  },
];

export function useCivRescueData() {
  const queryClient = useQueryClient();
  const seededRef = React.useRef(false);
  const [lastSync, setLastSync] = React.useState<Date | null>(null);

  const incidents = useQuery({
    queryKey: incidentsKey,
    queryFn: async () => {
      const { data, error } = await supabase.from("incidents").select("*").order("priority_score", { ascending: false });
      if (error) throw error;
      setLastSync(new Date());
      return data as Incident[];
    },
  });

  const volunteers = useQuery({
    queryKey: volunteersKey,
    queryFn: async () => {
      const { data, error } = await supabase.from("volunteers").select("*").order("full_name");
      if (error) throw error;
      return data as Volunteer[];
    },
  });

  const assignments = useQuery({
    queryKey: assignmentsKey,
    queryFn: async () => {
      const { data, error } = await supabase.from("assignments").select("*").order("assigned_at", { ascending: false });
      if (error) throw error;
      return data as Assignment[];
    },
  });

  React.useEffect(() => {
    const channel = supabase
      .channel("civrescue-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "incidents" }, () => {
        queryClient.invalidateQueries({ queryKey: incidentsKey });
        setLastSync(new Date());
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "volunteers" }, () => {
        queryClient.invalidateQueries({ queryKey: volunteersKey });
        setLastSync(new Date());
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "assignments" }, () => {
        queryClient.invalidateQueries({ queryKey: assignmentsKey });
        setLastSync(new Date());
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  React.useEffect(() => {
    if (seededRef.current || incidents.isLoading || volunteers.isLoading || incidents.error || volunteers.error) return;
    seededRef.current = true;

    const seed = async () => {
      if ((incidents.data?.length ?? 0) === 0) {
        await supabase.from("incidents").insert(baselineIncidents);
      }
      if ((volunteers.data?.length ?? 0) === 0) {
        await supabase.from("volunteers").insert(baselineVolunteers);
      }
      queryClient.invalidateQueries({ queryKey: incidentsKey });
      queryClient.invalidateQueries({ queryKey: volunteersKey });
      queryClient.invalidateQueries({ queryKey: assignmentsKey });
    };

    void seed();
  }, [incidents.data, incidents.error, incidents.isLoading, queryClient, volunteers.data, volunteers.error, volunteers.isLoading]);

  const createIncident = useMutation({
    mutationFn: async (payload: ReportIncidentValues) => {
      const districtPoint = districtCoordinates[payload.district] ?? districtCoordinates[gujaratDistricts[0]];
      const priority = calculatePriorityScore({ severity: payload.severity, affectedEstimate: payload.affectedEstimate });
      const { data, error } = await supabase
        .from("incidents")
        .insert({
          incident_code: incidentCode(),
          title: payload.title,
          incident_type: payload.incidentType,
          severity: payload.severity,
          status: "active",
          district: payload.district,
          latitude: districtPoint.lat,
          longitude: districtPoint.lng,
          affected_estimate: payload.affectedEstimate,
          priority_score: priority,
          reporter_name: payload.reporterName,
          reporter_phone: payload.reporterPhone,
          description: payload.description,
          triage_notes: payload.triageNotes || null,
        })
        .select("*")
        .single();
      if (error) throw error;
      return data as Incident;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: incidentsKey });
    },
  });

  const createAssignment = useMutation({
    mutationFn: async ({ incidentId, volunteerId, notes }: { incidentId: string; volunteerId: string; notes?: string }) => {
      const { error } = await supabase.from("assignments").upsert({
        incident_id: incidentId,
        volunteer_id: volunteerId,
        notes: notes ?? null,
        status: "assigned",
      });
      if (error) throw error;

      const { error: volunteerError } = await supabase
        .from("volunteers")
        .update({ availability: "busy", last_check_in: new Date().toISOString(), status_note: "Dispatched" })
        .eq("id", volunteerId);

      if (volunteerError) throw volunteerError;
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
      const { error } = await supabase.from("assignments").update({ status }).eq("id", assignmentId);
      if (error) throw error;

      if (status === "completed") {
        await supabase
          .from("volunteers")
          .update({ availability: "available", last_check_in: new Date().toISOString(), status_note: "Returned to standby" })
          .eq("id", volunteerId);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: assignmentsKey });
      queryClient.invalidateQueries({ queryKey: volunteersKey });
    },
  });

  const updateIncidentStatus = useMutation({
    mutationFn: async ({ incidentId, status }: { incidentId: string; status: Enums<"incident_status"> }) => {
      const { error } = await supabase.from("incidents").update({ status }).eq("id", incidentId);
      if (error) throw error;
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
