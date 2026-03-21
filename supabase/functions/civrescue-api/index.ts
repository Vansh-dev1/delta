import { createClient } from "npm:@supabase/supabase-js@2";
import { MongoClient, ObjectId } from "npm:mongodb@6.17.0";
import { z } from "npm:zod@3.25.76";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const actionSchema = z.object({
  action: z.enum([
    "get-incidents",
    "get-volunteers",
    "get-assignments",
    "create-incident",
    "update-incident-status",
    "create-assignment",
    "update-assignment-status",
  ]),
  payload: z.unknown().optional(),
});

const createIncidentSchema = z.object({
  emergencyType: z.enum(["Flood", "Earthquake", "Cyclone", "Heatwave", "Fire", "Landslide"]),
  location: z.string().trim().min(2).max(120),
  description: z.string().trim().min(15).max(1200),
  affectedEstimate: z.coerce.number().int().min(0).max(500000),
  reporterPhone: z.string().trim().regex(/^[0-9+\-\s]{8,20}$/),
});

const aiAssessmentSchema = z.object({
  severity_score: z.coerce.number().int().min(1).max(5),
  rescue_action: z.string().trim().min(5).max(400),
});

const createAssignmentSchema = z.object({
  incidentId: z.string().trim().min(1),
  volunteerId: z.string().trim().min(1),
  notes: z.string().trim().max(1000).optional(),
});

const updateIncidentStatusSchema = z.object({
  incidentId: z.string().trim().min(1),
  status: z.enum(["reported", "active", "contained", "resolved"]),
});

const updateAssignmentStatusSchema = z.object({
  assignmentId: z.string().trim().min(1),
  volunteerId: z.string().trim().min(1),
  status: z.enum(["assigned", "en_route", "on_site", "completed"]),
});

const districtCoordinates: Record<string, { lat: number; lng: number }> = {
  Ahmedabad: { lat: 23.0225, lng: 72.5714 },
  Surat: { lat: 21.1702, lng: 72.8311 },
  Vadodara: { lat: 22.3072, lng: 73.1812 },
  Rajkot: { lat: 22.3039, lng: 70.8022 },
  Bhavnagar: { lat: 21.7645, lng: 72.1519 },
  Jamnagar: { lat: 22.4707, lng: 70.0577 },
  Kutch: { lat: 23.7337, lng: 69.8597 },
  Junagadh: { lat: 21.5222, lng: 70.4579 },
  Gandhinagar: { lat: 23.2156, lng: 72.6369 },
  Mehsana: { lat: 23.588, lng: 72.3693 },
  Bharuch: { lat: 21.7051, lng: 72.9959 },
  Anand: { lat: 22.5645, lng: 72.9289 },
};

const severityWeights = {
  critical: 50,
  high: 35,
  medium: 20,
  low: 10,
} as const;

const baselineVolunteers = [
  {
    full_name: "Asha Patel",
    phone: "+91 98765 10001",
    district: "Ahmedabad",
    skills: ["Medical", "Search"],
    availability: "available",
    status_note: null,
    last_check_in: null,
  },
  {
    full_name: "Nirav Shah",
    phone: "+91 98765 10002",
    district: "Surat",
    skills: ["Logistics", "Relief"],
    availability: "busy",
    status_note: null,
    last_check_in: null,
  },
  {
    full_name: "Fatima Memon",
    phone: "+91 98765 10003",
    district: "Kutch",
    skills: ["Evacuation", "Field Ops"],
    availability: "available",
    status_note: null,
    last_check_in: null,
  },
  {
    full_name: "Harsh Trivedi",
    phone: "+91 98765 10004",
    district: "Vadodara",
    skills: ["Comms", "Medical"],
    availability: "offline",
    status_note: null,
    last_check_in: null,
  },
];

const baselineIncidents = [
  {
    incidentId: "CIV-AH401",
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
    incidentId: "CIV-SR188",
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

type VolunteerAvailability = "available" | "busy" | "offline";

let mongoClient: MongoClient | null = null;
let indexesReady = false;

const nowIso = () => new Date().toISOString();
const incidentCode = () => `CIV-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
const priorityScore = (severity: keyof typeof severityWeights, affectedEstimate: number) => {
  const affectedWeight = Math.min(40, Math.floor(affectedEstimate / 25));
  return Math.min(100, severityWeights[severity] + affectedWeight + 10);
};

function cleanString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || /^(undefined|null|nan)$/i.test(trimmed)) return null;
  return trimmed;
}

function normalizeAvailability(value: unknown): VolunteerAvailability {
  const normalized = cleanString(value)?.toLowerCase();
  if (normalized === "available" || normalized === "busy" || normalized === "offline") {
    return normalized;
  }
  return "available";
}

function normalizeSkills(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => cleanString(item)).filter((item): item is string => Boolean(item));
  }

  const fromString = cleanString(value);
  if (!fromString) return [];
  return fromString
    .split(",")
    .map((skill) => skill.trim())
    .filter(Boolean);
}

function normalizeTimestamp(value: unknown): string | null {
  const raw = cleanString(value);
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function normalizeVolunteerForStorage(doc: Record<string, unknown>) {
  const ts = nowIso();

  return {
    full_name: cleanString(doc.full_name) ?? cleanString(doc.fullName) ?? cleanString(doc.name) ?? "Unknown Volunteer",
    phone: cleanString(doc.phone) ?? cleanString(doc.contact) ?? "Unknown",
    district: cleanString(doc.district) ?? cleanString(doc.region) ?? "Unassigned",
    skills: normalizeSkills(doc.skills),
    availability: normalizeAvailability(doc.availability),
    status_note: cleanString(doc.status_note) ?? null,
    last_check_in: normalizeTimestamp(doc.last_check_in),
    created_at: normalizeTimestamp(doc.created_at) ?? ts,
    updated_at: normalizeTimestamp(doc.updated_at) ?? ts,
  };
}

function dbNameFromUri(uri: string) {
  try {
    const parsed = new URL(uri);
    const db = parsed.pathname.replace(/^\//, "").trim();
    return db || "civrescuedelta";
  } catch {
    return "civrescuedelta";
  }
}

async function getDb() {
  const mongoUri = Deno.env.get("MONGODB_URI");
  if (!mongoUri) throw new Error("MONGODB_URI is not configured");

  if (!mongoClient) {
    mongoClient = new MongoClient(mongoUri);
    await mongoClient.connect();
  }

  return mongoClient.db(dbNameFromUri(mongoUri));
}

function normalizeIncident(doc: Record<string, unknown>) {
  return {
    id: String(doc._id),
    incident_code: String(doc.incident_code),
    title: String(doc.title),
    incident_type: String(doc.incident_type),
    severity: String(doc.severity),
    status: String(doc.status),
    district: String(doc.district),
    latitude: Number(doc.latitude),
    longitude: Number(doc.longitude),
    affected_estimate: Number(doc.affected_estimate ?? 0),
    priority_score: Number(doc.priority_score ?? 0),
    reporter_name: String(doc.reporter_name),
    reporter_phone: String(doc.reporter_phone),
    description: String(doc.description),
    triage_notes: (doc.triage_notes as string | null) ?? null,
    severity_score: typeof doc.severity_score === "number" ? doc.severity_score : null,
    rescue_action: (doc.rescue_action as string | null) ?? null,
    created_at: String(doc.created_at),
    updated_at: String(doc.updated_at),
  };
}

function scoreToSeverity(score: number): "low" | "medium" | "high" | "critical" {
  if (score <= 2) return "low";
  if (score === 3) return "medium";
  if (score === 4) return "high";
  return "critical";
}

function inferDistrict(location: string): string | null {
  const normalized = location.trim().toLowerCase();
  const knownDistrict = Object.keys(districtCoordinates).find((district) => normalized.includes(district.toLowerCase()));
  return knownDistrict ?? null;
}

function fallbackAssessment(input: z.infer<typeof createIncidentSchema>) {
  const text = `${input.emergencyType} ${input.description}`.toLowerCase();

  let severityScore = 2;
  if (input.affectedEstimate >= 500) severityScore = 5;
  else if (input.affectedEstimate >= 200) severityScore = 4;
  else if (input.affectedEstimate >= 50) severityScore = 3;

  if (/(trapped|collapse|explosion|toxic|major fire|critical|severe)/.test(text)) {
    severityScore = Math.max(severityScore, 4);
  }
  if (/(massive|widespread|evacuat|urgent|rapidly rising)/.test(text)) {
    severityScore = Math.max(severityScore, 4);
  }
  if (["Earthquake", "Cyclone", "Fire"].includes(input.emergencyType)) {
    severityScore = Math.max(severityScore, 4);
  }

  const clamped = Math.max(1, Math.min(5, severityScore));
  return {
    severityScore: clamped,
    rescueAction: "AI triage temporarily unavailable. Use standard incident response playbook and verify onsite details.",
    severity: scoreToSeverity(clamped),
  };
}

function extractJsonObject(rawText: string): unknown {
  try {
    return JSON.parse(rawText);
  } catch {
    const start = rawText.indexOf("{");
    const end = rawText.lastIndexOf("}");
    if (start === -1 || end === -1 || end <= start) {
      throw new Error("Claude response did not contain valid JSON.");
    }

    return JSON.parse(rawText.slice(start, end + 1));
  }
}

async function scoreIncidentWithClaude(input: z.infer<typeof createIncidentSchema>) {
  const anthropicApiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!anthropicApiKey) {
    throw new Error("ANTHROPIC_API_KEY is not configured");
  }

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": anthropicApiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: "claude-3-5-haiku-latest",
      max_tokens: 220,
      system:
        "You are an emergency response triage model. Return only JSON with keys severity_score (1-5 integer) and rescue_action (short operational recommendation).",
      messages: [
        {
          role: "user",
          content: `Assess this emergency report and return strict JSON only:\n${JSON.stringify(input)}`,
        },
      ],
      temperature: 0.1,
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Claude API error (${response.status}): ${details.slice(0, 220)}`);
  }

  const payload = await response.json();
  const textBlocks = Array.isArray(payload?.content)
    ? payload.content.filter((item: { type?: string }) => item?.type === "text")
    : [];
  const text = typeof textBlocks[0]?.text === "string" ? textBlocks[0].text : "";

  if (!text) {
    throw new Error("Claude API returned an empty response.");
  }

  const parsed = aiAssessmentSchema.safeParse(extractJsonObject(text));
  if (!parsed.success) {
    throw new Error("Claude API returned invalid severity/action format.");
  }

  const score = Math.min(5, Math.max(1, parsed.data.severity_score));
  return {
    severityScore: score,
    rescueAction: parsed.data.rescue_action,
    severity: scoreToSeverity(score),
  };
}

function normalizeVolunteer(doc: Record<string, unknown>) {
  const normalized = normalizeVolunteerForStorage(doc);

  return {
    id: String(doc._id),
    full_name: normalized.full_name,
    phone: normalized.phone,
    district: normalized.district,
    skills: normalized.skills,
    availability: normalized.availability,
    status_note: normalized.status_note,
    last_check_in: normalized.last_check_in,
    created_at: normalized.created_at,
    updated_at: normalized.updated_at,
  };
}

function normalizeAssignment(doc: Record<string, unknown>) {
  return {
    id: String(doc._id),
    incident_id: String(doc.incident_id),
    volunteer_id: String(doc.volunteer_id),
    status: String(doc.status),
    notes: (doc.notes as string | null) ?? null,
    assigned_at: String(doc.assigned_at),
    updated_at: String(doc.updated_at),
  };
}

async function ensureIndexesAndSeed(db: ReturnType<MongoClient["db"]>) {
  const incidents = db.collection("incidents");
  const volunteers = db.collection("volunteers");
  const assignments = db.collection("assignments");

  if (!indexesReady) {
    await Promise.all([
      incidents.createIndexes([
        { key: { priority_score: -1 } },
        { key: { status: 1 } },
        { key: { severity: 1 } },
        { key: { district: 1 } },
        { key: { created_at: -1 } },
      ]),
      volunteers.createIndexes([{ key: { district: 1 } }, { key: { availability: 1 } }]),
      assignments.createIndexes([
        { key: { incident_id: 1 } },
        { key: { volunteer_id: 1 } },
        { key: { status: 1 } },
        { key: { incident_id: 1, volunteer_id: 1 }, unique: true },
      ]),
    ]);
    indexesReady = true;
  }

  const [incidentCount, volunteerCount] = await Promise.all([
    incidents.estimatedDocumentCount(),
    volunteers.estimatedDocumentCount(),
  ]);

  if (incidentCount === 0) {
    const ts = nowIso();
    await incidents.insertMany(
      baselineIncidents.map((item) => ({
        ...item,
        created_at: ts,
        updated_at: ts,
      })),
    );
  }

  if (volunteerCount === 0) {
    const ts = nowIso();
    await volunteers.insertMany(
      baselineVolunteers.map((item) => ({
        ...item,
        created_at: ts,
        updated_at: ts,
      })),
    );
    return;
  }

  const malformedVolunteers = await volunteers
    .find<Record<string, unknown>>({
      $or: [
        { full_name: { $exists: false } },
        { full_name: "" },
        { full_name: "undefined" },
        { district: { $exists: false } },
        { district: "" },
        { district: "undefined" },
        { phone: { $exists: false } },
        { phone: "" },
        { phone: "undefined" },
        { availability: { $exists: false } },
        { availability: "" },
        { availability: "undefined" },
        { availability: { $nin: ["available", "busy", "offline"] } },
        { created_at: { $exists: false } },
        { updated_at: { $exists: false } },
      ],
    })
    .toArray();

  if (malformedVolunteers.length > 0) {
    const operations = malformedVolunteers
      .filter((doc) => doc._id)
      .map((doc) => {
        const normalized = normalizeVolunteerForStorage(doc);

        return {
          updateOne: {
            filter: { _id: doc._id },
            update: {
              $set: {
                full_name: normalized.full_name,
                phone: normalized.phone,
                district: normalized.district,
                skills: normalized.skills,
                availability: normalized.availability,
                status_note: normalized.status_note,
                last_check_in: normalized.last_check_in,
                created_at: normalized.created_at,
                updated_at: nowIso(),
              },
            },
          },
        };
      });

    if (operations.length > 0) {
      await volunteers.bulkWrite(operations);
    }
  }
}

function getAdminClient() {
  const url = Deno.env.get("SUPABASE_URL");
  if (!url) throw new Error("SUPABASE_URL is not configured");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured");
  return createClient(url, key);
}

async function emitEvent(topic: string, entityId?: string, payload?: Record<string, unknown>) {
  const admin = getAdminClient();
  const { error } = await admin.from("civrescue_events").insert({
    topic,
    entity_id: entityId ?? null,
    payload: payload ?? {},
  });

  if (error) throw new Error(`Failed to emit realtime event: ${error.message}`);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), {
        status: 405,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const parsedAction = actionSchema.safeParse(await req.json());
    if (!parsedAction.success) {
      return new Response(JSON.stringify({ error: parsedAction.error.message }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const db = await getDb();
    await ensureIndexesAndSeed(db);

    const incidents = db.collection<Record<string, unknown>>("incidents");
    const volunteers = db.collection<Record<string, unknown>>("volunteers");
    const assignments = db.collection<Record<string, unknown>>("assignments");

    const { action, payload } = parsedAction.data;

    if (action === "get-incidents") {
      const data = await incidents.find({}).sort({ priority_score: -1 }).toArray();
      return new Response(JSON.stringify({ data: data.map(normalizeIncident) }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "get-volunteers") {
      const data = await volunteers.find({}).sort({ full_name: 1 }).toArray();
      return new Response(JSON.stringify({ data: data.map(normalizeVolunteer) }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "get-assignments") {
      const data = await assignments.find({}).sort({ assigned_at: -1 }).toArray();
      return new Response(JSON.stringify({ data: data.map(normalizeAssignment) }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "create-incident") {
      const parsed = createIncidentSchema.safeParse(payload);
      if (!parsed.success) {
        return new Response(JSON.stringify({ error: parsed.error.message }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const value = parsed.data;
      let ai: { severityScore: number; rescueAction: string; severity: "low" | "medium" | "high" | "critical" };

      try {
        ai = await scoreIncidentWithClaude(value);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown Claude error";
        console.error("Claude scoring failed, falling back to rule-based triage:", message);
        ai = fallbackAssessment(value);
      }

      const mappedDistrict = inferDistrict(value.location);
      const district = mappedDistrict ?? value.location;
      const districtPoint = mappedDistrict ? districtCoordinates[mappedDistrict] : districtCoordinates.Ahmedabad;
      const ts = nowIso();
      const code = incidentCode();
      const record = {
        incidentId: code,
        incident_code: code,
        title: `${value.emergencyType} at ${value.location}`,
        incident_type: value.emergencyType,
        severity: ai.severity,
        status: "active",
        district,
        latitude: districtPoint.lat,
        longitude: districtPoint.lng,
        affected_estimate: value.affectedEstimate,
        priority_score: priorityScore(ai.severity, value.affectedEstimate),
        reporter_name: "Public Reporter",
        reporter_phone: value.reporterPhone,
        description: value.description,
        triage_notes: ai.rescueAction,
        severity_score: ai.severityScore,
        rescue_action: ai.rescueAction,
        created_at: ts,
        updated_at: ts,
      };

      const inserted = await incidents.insertOne(record);
      await emitEvent("incident.changed", inserted.insertedId.toString(), { status: "active" });

      const created = await incidents.findOne({ _id: inserted.insertedId });
      return new Response(JSON.stringify({ data: created ? normalizeIncident(created) : null }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "update-incident-status") {
      const parsed = updateIncidentStatusSchema.safeParse(payload);
      if (!parsed.success) {
        return new Response(JSON.stringify({ error: parsed.error.message }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { incidentId, status } = parsed.data;
      await incidents.updateOne({ _id: new ObjectId(incidentId) }, { $set: { status, updated_at: nowIso() } });
      await emitEvent("incident.changed", incidentId, { status });

      return new Response(JSON.stringify({ data: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "create-assignment") {
      const parsed = createAssignmentSchema.safeParse(payload);
      if (!parsed.success) {
        return new Response(JSON.stringify({ error: parsed.error.message }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { incidentId, volunteerId, notes } = parsed.data;
      const existing = await assignments.findOne({ incident_id: incidentId, volunteer_id: volunteerId });
      const ts = nowIso();

      let assignmentId: ObjectId;
      if (existing?._id) {
        assignmentId = existing._id as ObjectId;
        await assignments.updateOne(
          { _id: assignmentId },
          {
            $set: {
              status: "assigned",
              notes: notes ?? null,
              updated_at: ts,
            },
          },
        );
      } else {
        const inserted = await assignments.insertOne({
          incident_id: incidentId,
          volunteer_id: volunteerId,
          status: "assigned",
          notes: notes ?? null,
          assigned_at: ts,
          updated_at: ts,
        });
        assignmentId = inserted.insertedId;
      }

      await volunteers.updateOne(
        { _id: new ObjectId(volunteerId) },
        {
          $set: {
            availability: "busy",
            last_check_in: ts,
            status_note: "Dispatched",
            updated_at: ts,
          },
        },
      );

      await emitEvent("assignment.changed", assignmentId.toString(), { volunteer_id: volunteerId, status: "assigned" });
      await emitEvent("volunteer.changed", volunteerId, { availability: "busy" });

      const assignment = await assignments.findOne({ _id: assignmentId });
      return new Response(JSON.stringify({ data: assignment ? normalizeAssignment(assignment) : null }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "update-assignment-status") {
      const parsed = updateAssignmentStatusSchema.safeParse(payload);
      if (!parsed.success) {
        return new Response(JSON.stringify({ error: parsed.error.message }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { assignmentId, volunteerId, status } = parsed.data;
      const ts = nowIso();

      await assignments.updateOne(
        { _id: new ObjectId(assignmentId) },
        {
          $set: {
            status,
            updated_at: ts,
          },
        },
      );

      if (status === "completed") {
        await volunteers.updateOne(
          { _id: new ObjectId(volunteerId) },
          {
            $set: {
              availability: "available",
              last_check_in: ts,
              status_note: "Returned to standby",
              updated_at: ts,
            },
          },
        );
        await emitEvent("volunteer.changed", volunteerId, { availability: "available" });
      }

      await emitEvent("assignment.changed", assignmentId, { status });
      return new Response(JSON.stringify({ data: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Unsupported action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
