import { createClient } from "npm:@supabase/supabase-js@2";
import { MongoClient } from "npm:mongodb@6.17.0";
import { z } from "npm:zod@3.25.76";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version, x-twilio-signature",
};

const incidentTypeOptions = ["Flood", "Earthquake", "Cyclone", "Heatwave", "Fire", "Landslide"] as const;

const smsPayloadSchema = z.object({
  Body: z.string().trim().min(1).max(1600),
  From: z.string().trim().min(5).max(40),
  To: z.string().trim().min(5).max(40).optional(),
  MessageSid: z.string().trim().min(8),
  AccountSid: z.string().trim().min(8),
});

const aiExtractionSchema = z.object({
  location: z.string().trim().min(2).max(120),
  severity_score: z.coerce.number().int().min(1).max(5),
  people_count: z.coerce.number().int().min(0).max(500000),
  emergency_type: z.enum(incidentTypeOptions),
  rescue_action: z.string().trim().min(5).max(400).optional(),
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

type IncidentSeverity = keyof typeof severityWeights;

let mongoClient: MongoClient | null = null;
let indexesReady = false;

const nowIso = () => new Date().toISOString();
const incidentCode = () => `CIV-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

const priorityScore = (severity: IncidentSeverity, affectedEstimate: number) => {
  const affectedWeight = Math.min(40, Math.floor(affectedEstimate / 25));
  return Math.min(100, severityWeights[severity] + affectedWeight + 10);
};

function scoreToSeverity(score: number): IncidentSeverity {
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

async function ensureIndexes(db: ReturnType<MongoClient["db"]>) {
  if (indexesReady) return;
  const incidents = db.collection("incidents");
  await incidents.createIndexes([
    { key: { priority_score: -1 } },
    { key: { status: 1 } },
    { key: { severity: 1 } },
    { key: { district: 1 } },
    { key: { created_at: -1 } },
    { key: { twilio_message_sid: 1 }, unique: true, sparse: true },
  ]);
  indexesReady = true;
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

function inferEmergencyTypeFromText(text: string): (typeof incidentTypeOptions)[number] {
  const t = text.toLowerCase();
  if (t.includes("earthquake") || t.includes("tremor")) return "Earthquake";
  if (t.includes("cyclone") || t.includes("storm")) return "Cyclone";
  if (t.includes("heat") || t.includes("heatwave")) return "Heatwave";
  if (t.includes("fire") || t.includes("smoke") || t.includes("burn")) return "Fire";
  if (t.includes("landslide") || t.includes("mudslide")) return "Landslide";
  return "Flood";
}

function inferPeopleCountFromText(text: string): number {
  const matched = text.match(/\b(\d{1,6})\b/g);
  if (!matched?.length) return 0;
  const value = Number(matched[0]);
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(500000, Math.trunc(value)));
}

async function extractIncidentFromSms(body: string) {
  const anthropicApiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!anthropicApiKey) throw new Error("ANTHROPIC_API_KEY is not configured");

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": anthropicApiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: "claude-3-5-haiku-latest",
      max_tokens: 260,
      temperature: 0.1,
      system:
        "You extract emergency incident fields from SMS text. Return only strict JSON with keys: location (string), severity_score (integer 1-5), people_count (integer >=0), emergency_type (one of Flood, Earthquake, Cyclone, Heatwave, Fire, Landslide), rescue_action (short recommendation).",
      messages: [
        {
          role: "user",
          content: `Extract incident details from this SMS and return JSON only:\n${body}`,
        },
      ],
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
  if (!text) throw new Error("Claude API returned an empty response.");

  const parsed = aiExtractionSchema.safeParse(extractJsonObject(text));
  if (parsed.success) return parsed.data;

  return {
    location: "Ahmedabad",
    severity_score: 3,
    people_count: inferPeopleCountFromText(body),
    emergency_type: inferEmergencyTypeFromText(body),
    rescue_action: "Manual review required for ambiguous SMS details.",
  };
}

async function hmacSha1Base64(secret: string, value: string) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-1" }, false, [
    "sign",
  ]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(value));
  const bytes = new Uint8Array(signature);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i += 1) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

async function verifyTwilioSignature({
  authToken,
  signature,
  url,
  params,
}: {
  authToken: string;
  signature: string;
  url: string;
  params: URLSearchParams;
}) {
  const sorted = Array.from(params.entries()).sort(([a], [b]) => a.localeCompare(b));
  const data = `${url}${sorted.map(([k, v]) => `${k}${v}`).join("")}`;
  const expected = await hmacSha1Base64(authToken, data);
  return safeEqual(expected, signature);
}

function twiml(body: string) {
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${body}</Message></Response>`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") {
      return new Response("Method not allowed", { status: 405, headers: corsHeaders });
    }

    const twilioAuthToken = Deno.env.get("TWILIO_AUTH_TOKEN");
    if (!twilioAuthToken) throw new Error("TWILIO_AUTH_TOKEN is not configured");
    const twilioAccountSid = Deno.env.get("TWILIO_ACCOUNT_SID");
    if (!twilioAccountSid) throw new Error("TWILIO_ACCOUNT_SID is not configured");

    const signature = req.headers.get("x-twilio-signature");
    if (!signature) {
      return new Response("Missing Twilio signature", { status: 401, headers: corsHeaders });
    }

    const rawBody = await req.text();
    const params = new URLSearchParams(rawBody);

    const isValidSignature = await verifyTwilioSignature({
      authToken: twilioAuthToken,
      signature,
      url: req.url,
      params,
    });
    if (!isValidSignature) {
      return new Response("Invalid Twilio signature", { status: 403, headers: corsHeaders });
    }

    const bodyObject: Record<string, string> = {};
    for (const [key, value] of params.entries()) bodyObject[key] = value;

    const parsedSms = smsPayloadSchema.safeParse(bodyObject);
    if (!parsedSms.success) {
      return new Response(JSON.stringify({ error: parsedSms.error.message }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const sms = parsedSms.data;
    if (sms.AccountSid !== twilioAccountSid) {
      return new Response("Account mismatch", { status: 403, headers: corsHeaders });
    }

    const db = await getDb();
    await ensureIndexes(db);
    const incidents = db.collection<Record<string, unknown>>("incidents");

    const existing = await incidents.findOne({ twilio_message_sid: sms.MessageSid });
    if (existing?._id) {
      return new Response(twiml("Incident already received."), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/xml" },
      });
    }

    const extracted = await extractIncidentFromSms(sms.Body);
    const severity = scoreToSeverity(extracted.severity_score);
    const mappedDistrict = inferDistrict(extracted.location);
    const district = mappedDistrict ?? extracted.location;
    const districtPoint = mappedDistrict ? districtCoordinates[mappedDistrict] : districtCoordinates.Ahmedabad;
    const ts = nowIso();

    const code = incidentCode();
    const record = {
      twilio_message_sid: sms.MessageSid,
      incidentId: code,
      incident_code: code,
      title: `${extracted.emergency_type} at ${extracted.location}`,
      incident_type: extracted.emergency_type,
      severity,
      status: "active",
      district,
      latitude: districtPoint.lat,
      longitude: districtPoint.lng,
      affected_estimate: extracted.people_count,
      priority_score: priorityScore(severity, extracted.people_count),
      reporter_name: "SMS Reporter",
      reporter_phone: sms.From,
      description: sms.Body,
      triage_notes: extracted.rescue_action ?? "Auto-triaged from SMS.",
      severity_score: extracted.severity_score,
      rescue_action: extracted.rescue_action ?? "Auto-triaged from SMS.",
      created_at: ts,
      updated_at: ts,
    };

    const inserted = await incidents.insertOne(record);
    await emitEvent("incident.changed", inserted.insertedId.toString(), { status: "active" });

    return new Response(twiml(`Incident logged. Ref ${record.incident_code}`), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/xml" },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
