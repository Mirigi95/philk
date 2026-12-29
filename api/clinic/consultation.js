import { firestore } from "../_utilis/firebaseAdmin.js";
import { verifySession } from "../auth/verify.js";
import { FieldValue } from "firebase-admin/firestore";

// Firestore treats "/" as a path separator, so an ID like "04/12/26" is saved as
// facility/…/consultations/04 → subcollection 12 → document 26 (a nested path).
// Always convert the human-readable ID to a slash-free document ID.
const toDocId = (v) =>
  String(v ?? "")
    .trim()
    .replace(/[\/\\]+/g, "-");

const MIN_SEARCH_LENGTH = 5;

// Kenyan numbers are stored in many shapes (0712…, 712…, +254 712…); build the likely variants.
function phoneVariants(term) {
  if (/[a-z]/i.test(term)) return []; // contains letters: not a phone number
  const digits = term.replace(/\D/g, "");
  if (digits.length < 9) return [];
  const last9 = digits.slice(-9);
  return [...new Set([term, digits, `0${last9}`, `254${last9}`, `+254${last9}`])];
}

export default async function handler(req, res) {
  const session = await verifySession(req, res);
  if (!session) return; // verifySession manages 401 response if missing/invalid

  const tenantId = session.clientId;
  const createdBy = session.name || "System";

  if (!tenantId) {
    return res.status(403).json({ error: "User account is not assigned to a facility." });
  }

  const { method } = req;
  const body = req.body || {};

  const facilityRef = firestore.collection("facility").doc(tenantId);
  const treatmentCollection = facilityRef.collection("consultations");
  const appointCollection = facilityRef.collection("appointments");

  switch (method) {
    case "POST": {
      try {
        const {
          appointmentId = "",
          clientId = "",
          chiefComplaint = "",
          associatedSymptoms = "",
          onset = "",
          duration = "",
          severity = "",
          treatmentTried = "",
          historyOfIllness = "",
          reviewOfSystems = "",
          tests = [],
          physicalExam = "",
          assessment = "",
          diagnosisCode = "",
          plan = "",
          medications = "",
          notes = "",
          followUpDate = null,
          hasAllergies = false,
          allergies = "",
          hasHistory = false,
          patientHistory = "",
          familyHistory = "",
          hasSocialHistory = false,
          socialHistory = "",
          vitalSigns = {},
        } = body;

        if (!chiefComplaint) {
          return res.status(400).json({
            error: "Missing required field: chiefComplaint is required.",
          });
        }

        // "04/12/26" -> "04-12-26" (single document, no nested path)
        const docId = toDocId(appointmentId);
        if (!docId) {
          return res.status(400).json({
            error: "Missing required field: appointmentId is required for direct linking.",
          });
        }

        let followUp = null;
        if (followUpDate) {
          followUp = new Date(followUpDate);
          if (isNaN(followUp.getTime())) {
            return res.status(400).json({ error: "followUpDate is not a valid date." });
          }
        }

        const consultationRef = treatmentCollection.doc(docId);
        const appointmentRef = appointCollection.doc(docId);

        // The old code used set({ merge: true }) on the appointment, which silently
        // created a ghost appointment when the ID didn't exist. Check first.
        const [apptSnap, existingSnap] = await Promise.all([
          appointmentRef.get(),
          consultationRef.get(),
        ]);

        if (!apptSnap.exists) {
          return res.status(404).json({ error: "Appointment not found in your facility." });
        }
        if (existingSnap.exists) {
          return res
            .status(409)
            .json({ error: "A consultation already exists for this appointment." });
        }

        const formattedVitalSigns = {
          bloodPressure: String(vitalSigns?.bloodPressure || ""),
          temperature: String(vitalSigns?.temperature || ""),
          pulse: String(vitalSigns?.pulse || ""),
          respiratoryRate: String(vitalSigns?.respiratoryRate || ""),
          oxygenSaturation: String(vitalSigns?.oxygenSaturation || ""),
          painLevel: String(vitalSigns?.painLevel || "0"),
        };

        const formattedTests = Array.isArray(tests)
          ? tests.map((t) => String(t).trim()).filter(Boolean)
          : [];

        const consultationData = {
          appointmentId: docId,
          displayId: String(appointmentId).trim(), // original, e.g. "04/12/26"
          clientId: String(clientId),
          doctor: createdBy,
          chiefComplaint: String(chiefComplaint),
          associatedSymptoms: String(associatedSymptoms),
          onset: String(onset),
          duration: String(duration),
          severity: String(severity),
          treatmentTried: String(treatmentTried),
          historyOfIllness: String(historyOfIllness),
          reviewOfSystems: String(reviewOfSystems),
          tests: formattedTests,
          physicalExam: String(physicalExam),
          assessment: String(assessment),
          diagnosisCode: String(diagnosisCode),
          plan: String(plan),
          medications: String(medications),
          notes: String(notes),
          followUpDate: followUp,

          hasAllergies: Boolean(hasAllergies),
          allergies: hasAllergies ? String(allergies) : "",
          hasHistory: Boolean(hasHistory),
          patientHistory: hasHistory ? String(patientHistory) : "",
          familyHistory: hasHistory ? String(familyHistory) : "",
          hasSocialHistory: Boolean(hasSocialHistory),
          socialHistory: hasSocialHistory ? String(socialHistory) : "",

          vitalSigns: formattedVitalSigns,
        };

        // Both writes succeed or fail together
        const batch = firestore.batch();
        batch.set(consultationRef, {
          ...consultationData,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
        batch.update(appointmentRef, {
          status: "completed",
          consultationId: docId,
          updatedAt: FieldValue.serverTimestamp(),
        });
        await batch.commit();

        // Return plain data (serverTimestamp sentinels can't be serialized to JSON)
        return res.status(201).json({
          message: "Consultation created and appointment completed successfully",
          id: docId,
          data: consultationData,
        });
      } catch (error) {
        console.error("Error creating consultation:", error);
        return res.status(500).json({ error: "Failed to create consultation record" });
      }
    }

    case "GET": {
      try {
        const { appointmentId, clientId, q } = req.query || {};

        // Direct lookup by appointment (accepts "04/12/26" or "04-12-26")
        if (appointmentId) {
          const docId = toDocId(appointmentId);
          const docSnap = await treatmentCollection.doc(docId).get();

          if (!docSnap.exists) {
            return res.status(404).json({ message: "No consultation record found for appointment" });
          }

          return res.status(200).json({ id: docSnap.id, ...docSnap.data() });
        }

        // Patient history by exact clientId (needs composite index: clientId + createdAt desc)
        if (clientId) {
          const snapshot = await treatmentCollection
            .where("clientId", "==", String(clientId))
            .orderBy("createdAt", "desc")
            .limit(200)
            .get();

          return res.status(200).json(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
        }

        // ── Search: exact phone number / client ID / national ID only ──
        // There is deliberately no "list everything" fallback: patient records are
        // only returned for a specific patient that staff identified.
        const term = typeof q === "string" ? q.trim() : "";
        if (term.length < MIN_SEARCH_LENGTH) {
          return res.status(400).json({
            message: `Enter at least ${MIN_SEARCH_LENGTH} characters: phone number, client ID or national ID.`,
          });
        }

        const clientsCol = facilityRef.collection("clients");
        let matchedBy = null;
        let clientDocs = [];

        const tryQuery = async (field, op, value, label) => {
          if (clientDocs.length) return;
          const snap = await clientsCol.where(field, op, value).limit(10).get();
          if (!snap.empty) {
            clientDocs = snap.docs;
            matchedBy = label;
          }
        };

        await tryQuery("clientId", "in", [...new Set([term, term.toUpperCase()])], "clientId");
        const variants = phoneVariants(term);
        if (variants.length) await tryQuery("phone", "in", variants, "phone");
        await tryQuery("idNo", "==", term, "idNo");

        // Audit trail: who searched, how it matched, how many hits. The search text itself is not stored.
        try {
          await facilityRef.collection("auditLogs").add({
            action: "consultation_search",
            by: createdBy,
            matchedBy: matchedBy || "none",
            matches: clientDocs.length,
            at: new Date().toISOString(),
          });
        } catch (logErr) {
          console.error("Audit log write failed:", logErr);
        }

        if (clientDocs.length === 0) {
          return res.status(200).json({ matchedBy: null, clients: [], records: [] });
        }

        const clients = clientDocs.map((d) => {
          const c = d.data();
          return {
            clientId: c.clientId || d.id,
            fullName: c.fullName || "",
            phone: c.phone || "",
            idNo: c.idNo || "",
          };
        });

        const perClient = await Promise.all(
          clients.map(async (c) => {
            const snap = await treatmentCollection
              .where("clientId", "==", c.clientId)
              .orderBy("createdAt", "desc")
              .limit(100)
              .get();
            return snap.docs.map((d) => ({ id: d.id, ...d.data(), patientName: c.fullName }));
          })
        );

        return res.status(200).json({ matchedBy, clients, records: perClient.flat() });
      } catch (error) {
        console.error("Error fetching consultations:", error);
        return res.status(500).json({ error: "Failed to fetch consultation records" });
      }
    }

    default: {
      res.setHeader("Allow", ["GET", "POST"]);
      return res.status(405).json({ error: `Method ${method} Not Allowed` });
    }
  }
}