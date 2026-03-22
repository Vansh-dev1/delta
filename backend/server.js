import express from "express";
import cors from "cors";
import { MongoClient, ObjectId } from "mongodb";
import dotenv from "dotenv";

dotenv.config({ path: "../.env" }); // Load from parent directory

const app = express();
app.use(cors());
app.use(express.json());

let dbInstance = null;
let clientInstance = null;

async function getDb() {
  if (dbInstance) return dbInstance;
  
  if (!clientInstance) {
    console.log("Connecting to MongoDB...");
    const uri = process.env.MONGODB_URI || "mongodb+srv://pt65:Tushar%40123@odoo-gcet.u0nyihz.mongodb.net/civrescuedelta?appName=ODOO-GCET";
    clientInstance = new MongoClient(uri);
    try {
      await clientInstance.connect();
      console.log("Connected to MongoDB cluster!");
    } catch (err) {
      clientInstance = null;
      throw new Error("MongoDB Connection Failed: " + err.message);
    }
  }
  
  dbInstance = clientInstance.db("civrescuedelta");
  await initializeBaselineData(dbInstance);
  return dbInstance;
}

const severityWeights = { critical: 60, high: 40, medium: 20, low: 0 };
const priorityScore = (severity, affectedEstimate) => {
  const affectedWeight = Math.min(40, Math.floor(affectedEstimate / 25));
  return Math.min(100, severityWeights[severity] + affectedWeight + 10);
};

const nowIso = () => new Date().toISOString();
const genId = () => Math.random().toString(36).slice(2, 8).toUpperCase();

async function initializeBaselineData(db) {
  const volunteersCollection = db.collection("volunteers");
  const count = await volunteersCollection.countDocuments();
  if (count === 0) {
    const baselineVolunteers = [
      { id: "v1", full_name: "Amit Patel", phone: "+91 98765 00001", district: "Ahmedabad", skills: ["Medical", "Search"], availability: "available", created_at: nowIso() },
      { id: "v2", full_name: "Neha Desai", phone: "+91 98765 00002", district: "Surat", skills: ["Logistics", "Communications"], availability: "busy", created_at: nowIso() },
      { id: "v3", full_name: "Rohan Shah", phone: "+91 98765 00003", district: "Vadodara", skills: ["Heavy Machinery", "Rescue"], availability: "available", created_at: nowIso() },
      { id: "v4", full_name: "Pooja Mehta", phone: "+91 98765 00004", district: "Rajkot", skills: ["Medical", "Water Rescue"], availability: "offline", created_at: nowIso() },
    ];
    await volunteersCollection.insertMany(baselineVolunteers);
  }

  const incidentsCollection = db.collection("incidents");
  const incCount = await incidentsCollection.countDocuments();
  if (incCount === 0) {
    const baselineIncidents = [
      {
        id: "inc1", incidentId: "inc1", incident_code: "CIV-" + genId(), title: "Major Urban Flooding", incident_type: "Flood", severity: "high",
        status: "active", district: "Ahmedabad", latitude: 23.0225, longitude: 72.5714, affected_estimate: 500,
        priority_score: priorityScore("high", 500), reporter_name: "System", reporter_phone: "-", description: "Severe flooding in low-lying areas.", triage_notes: "Dispatch immediate swift water rescue teams.", created_at: nowIso()
      },
      {
        id: "inc2", incidentId: "inc2", incident_code: "CIV-" + genId(), title: "Industrial Fire Cluster", incident_type: "Fire", severity: "critical",
        status: "active", district: "Surat", latitude: 21.1702, longitude: 72.8311, affected_estimate: 120,
        priority_score: priorityScore("critical", 120), reporter_name: "Fire Command", reporter_phone: "-", description: "Fire spread across two units.", triage_notes: "Immediate cordon advised.", created_at: nowIso()
      },
      {
        id: "inc3", incidentId: "inc3", incident_code: "CIV-" + genId(), title: "Highway Landslide Blockage", incident_type: "Landslide", severity: "medium",
        status: "reported", district: "Rajkot", latitude: 22.3039, longitude: 70.8022, affected_estimate: 45,
        priority_score: priorityScore("medium", 45), reporter_name: "Highway Patrol", reporter_phone: "-", description: "Mudslide trapping vehicles.", triage_notes: "Earthmovers requested.", created_at: nowIso()
      }
    ];
    await incidentsCollection.insertMany(baselineIncidents);
  }
}

// Pre-warm connection
getDb().catch(err => console.error("Failed to connect to MongoDB at startup:", err.message));

app.post("/api/civrescue", async (req, res) => {
  try {
    const db = await getDb();
    const { action, payload } = req.body;

    if (action === "get-incidents") {
      const data = await db.collection("incidents").find({}).sort({ created_at: -1 }).toArray();
      // map _id to keep consistent with frontend if needed, but we use string 'id'
      return res.json({ data });
    }

    if (action === "get-volunteers") {
      const data = await db.collection("volunteers").find({}).sort({ full_name: 1 }).toArray();
      return res.json({ data });
    }

    if (action === "get-assignments") {
      const data = await db.collection("assignments").find({}).sort({ created_at: -1 }).toArray();
      return res.json({ data });
    }

    if (action === "get-missing-persons") {
      const data = await db.collection("missing_persons").find({}).sort({ created_at: -1 }).toArray();
      return res.json({ data });
    }

    if (action === "create-volunteer") {
      const { full_name, phone, district, skills } = payload;
      const newVolunteer = {
        id: "v-" + Date.now().toString(),
        full_name,
        phone,
        district,
        skills: Array.isArray(skills) ? skills : skills.split(",").map(s => s.trim()).filter(Boolean),
        availability: "available",
        created_at: nowIso()
      };
      await db.collection("volunteers").insertOne(newVolunteer);
      return res.json({ data: newVolunteer });
    }

    if (action === "create-incident") {
      const { emergencyType, location, description, affectedEstimate, reporterPhone } = payload;

      // Simulate AI Triage locally since we dropped edge functions for now
      const severityLevels = ["low", "medium", "high", "critical"];
      const severity = severityLevels[Math.floor(Math.random() * severityLevels.length)];

      const newIncident = {
        incidentId: "inc-" + Date.now().toString(),
        id: "inc-" + Date.now().toString(),
        incident_code: "CIV-" + genId(),
        title: `${emergencyType} Emergency at ${location.substring(0, 20)}`,
        incident_type: emergencyType,
        severity: severity,
        status: "reported",
        district: location, // Approximation for now
        latitude: 22.2587 + (Math.random() - 0.5),
        longitude: 71.1924 + (Math.random() - 0.5),
        affected_estimate: affectedEstimate,
        priority_score: priorityScore(severity, affectedEstimate),
        reporter_name: "Citizen",
        reporter_phone: reporterPhone,
        description: description,
        triage_notes: `AI Triage: Advised standard response for ${emergencyType}.`,
        created_at: nowIso(),
        updated_at: nowIso(),
      };

      // --- Autonomous AI Dispatch Engine ---
      const volunteers = await db.collection("volunteers").find({ availability: "available" }).toArray();
      let targetSkills = [];
      let resources = [];
      
      if (emergencyType === "Flood") {
        targetSkills = ["Water Rescue", "Diving", "Medical", "Logistics", "Rescue"];
        resources = ["Zodiac Rescue Boats", "Life Jackets", "Heavy Duty Pumps", "Medical Kits"];
      } else if (emergencyType === "Fire") {
        targetSkills = ["Firefighting", "Search & Rescue", "Medical", "Driver"];
        resources = ["Fire Extinguishers", "Thermal Drones", "Respirator Masks", "Burns Kits"];
      } else if (emergencyType === "Earthquake") {
        targetSkills = ["Heavy Machinery", "Engineering", "Search & Rescue", "Medical"];
        resources = ["Excavators", "Concrete Saws", "Acoustic Sensors", "Field Tents"];
      } else {
        targetSkills = ["Medical", "Communications", "Logistics"];
        resources = ["First Aid Kits", "Satellite Phones", "Emergency Rations"];
      }

      const matchingVols = volunteers.filter(v => 
        v.skills && v.skills.some(skill => targetSkills.some(ts => skill.toLowerCase().includes(ts.toLowerCase())))
      );
      
      const shuffled = matchingVols.sort(() => 0.5 - Math.random());
      const requiredHeadcount = severity === "critical" ? 8 : severity === "high" ? 5 : 3;
      const bestFitIds = shuffled.slice(0, requiredHeadcount).map(v => v.id);

      newIncident.ai_dispatch_plan = {
        recommended_volunteers: bestFitIds,
        headcount_required: requiredHeadcount,
        required_resources: resources,
        tactical_reasoning: `Based on the ${severity} threat matrix for a ${emergencyType} event, structural deployment requires specialized ${targetSkills.join(", ")} personnel. AI analysis confirms ${bestFitIds.length} active registered operatives fit these precise criteria.`
      };

      // Commit Incident Record
      await db.collection("incidents").insertOne(newIncident);

      // Auto-deploy volunteers via instant assignment records
      if (bestFitIds.length > 0) {
        const autoAssignments = bestFitIds.map(vid => ({
          id: "asn-" + Date.now().toString() + Math.random().toString(36).substr(2, 5),
          incident_id: newIncident.id,
          volunteer_id: vid,
          status: "dispatched",
          notes: "Autonomously deployed by Command AI.",
          created_at: nowIso(),
          updated_at: nowIso()
        }));
        await db.collection("assignments").insertMany(autoAssignments);
      }

      return res.json({ data: newIncident });
    }

    if (action === "update-incident-status") {
      const { incidentId, status } = payload;
      await db.collection("incidents").updateOne({ id: incidentId }, { $set: { status, updated_at: nowIso() } });
      return res.json({ data: { success: true } });
    }

    if (action === "create-assignment") {
      const { incidentId, volunteerId, notes } = payload;
      const existing = await db.collection("assignments").findOne({ incident_id: incidentId, volunteer_id: volunteerId });
      if (existing) {
        return res.status(400).json({ error: "Volunteer is already assigned to this incident." });
      }

      const newAssignment = {
        id: "assg-" + Date.now().toString(),
        incident_id: incidentId,
        volunteer_id: volunteerId,
        status: "dispatched",
        notes: notes || "",
        created_at: nowIso(),
        updated_at: nowIso(),
      };

      await db.collection("assignments").insertOne(newAssignment);
      await db.collection("volunteers").updateOne({ id: volunteerId }, { $set: { availability: "busy" } });

      return res.json({ data: newAssignment });
    }

    if (action === "update-assignment-status") {
      const { assignmentId, status, volunteerId } = payload;
      await db.collection("assignments").updateOne({ id: assignmentId }, { $set: { status, updated_at: nowIso() } });

      if (status === "completed" || status === "recalled") {
        await db.collection("volunteers").updateOne({ id: volunteerId }, { $set: { availability: "available" } });
      }
      return res.json({ data: { success: true } });
    }

    if (action === "create-missing-person") {
      const newPerson = {
        id: "mp-" + Date.now().toString(),
        ...payload,
        status: "missing",
        created_at: nowIso(),
        updated_at: nowIso(),
      };
      await db.collection("missing_persons").insertOne(newPerson);
      return res.json({ data: newPerson });
    }

    if (action === "update-missing-person-status") {
      const { personId, status } = payload;
      await db.collection("missing_persons").updateOne({ id: personId }, { $set: { status, updated_at: nowIso() } });
      return res.json({ data: { success: true } });
    }

    return res.status(400).json({ error: "Unknown action" });
  } catch (err) {
    console.error("API Error:", err);
    return res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => {
  console.log(`CivRescue backend running on http://localhost:${PORT}`);
});
