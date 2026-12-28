import { firestore } from "../_utilis/firebaseAdmin.js";
import { verifySession } from "../auth/verify.js";

const UPDATABLE_FIELDS = ["clientName", "appointmentDate", "doctorName", "notes", "status"];
const MAX_LIST = 500;

// MM/YY from an appointment date. Reads ISO strings directly so the month
// doesn't shift with the server's timezone; falls back to Date parsing.
// Returns null for an invalid date (the old version produced "NaN/NaN" IDs).
function getMMYY(dateString) {
  if (typeof dateString !== "string" || !dateString.trim()) return null;

  const iso = dateString.trim().match(/^(\d{4})-(\d{2})-\d{2}/);
  if (iso) {
    const month = Number(iso[2]);
    if (month < 1 || month > 12) return null;
    return `${iso[2]}/${iso[1].slice(-2)}`;
  }

  const date = new Date(dateString);
  if (isNaN(date.getTime())) return null;
  return `${String(date.getMonth() + 1).padStart(2, "0")}/${String(date.getFullYear()).slice(-2)}`;
}

const isValidDocId = (id) => typeof id === "string" && id.trim().length > 0 && !id.includes("/");

export default async function handler(req, res) {
  // 1. Authenticate & extract tenant session
  const session = await verifySession(req, res);
  if (!session) return; // verifySession returns 401/403 directly on failure

  const facilityId = session.clientId;
  const createdBy = session.name || "System";

  if (!facilityId) {
    return res.status(403).json({ message: "User account is not assigned to a facility." });
  }

  const { method } = req;
  const body = req.body || {};

  try {
    const facilityRef = firestore.collection("facility").doc(facilityId);
    const apptsCollection = facilityRef.collection("appointments");
    const counterRef = facilityRef.collection("counters").doc("appointments");

    switch (method) {
      // ───────────── READ ─────────────
      case "GET": {
        let q = apptsCollection;
        const { clientId, status } = req.query || {};
        if (typeof clientId === "string" && clientId) q = q.where("clientId", "==", clientId);
        if (typeof status === "string" && status) q = q.where("status", "==", status);

        // NOTE: combining where() with orderBy("createdAt") needs a composite
        // index in Firestore; the console error link will create it.
        const snapshot = await q.orderBy("createdAt", "desc").limit(MAX_LIST).get();
        const appointments = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));

        return res.status(200).json(appointments);
      }

      // ───────────── CREATE ─────────────
      case "POST": {
        const { clientId, clientName, appointmentDate, doctorName, notes, status } = body;

        if (!clientId || !appointmentDate) {
          return res.status(400).json({ message: "clientId and appointmentDate are required." });
        }

        const mmYY = getMMYY(appointmentDate);
        if (!mmYY) {
          return res.status(400).json({ message: "appointmentDate is not a valid date." });
        }

        // Transaction keeps concurrent creates from sharing a sequence number
        const appointmentData = await firestore.runTransaction(async (transaction) => {
          const counterDoc = await transaction.get(counterRef);
          const currentSeq = (counterDoc.exists ? counterDoc.data().currentSequence || 0 : 0) + 1;

          const formattedSeq = String(currentSeq).padStart(2, "0");
          const displayId = `${formattedSeq}/${mmYY}`; // human-readable: 01/12/26
          const docId = `${formattedSeq}-${mmYY.replace("/", "-")}`; // Firestore-safe: 01-12-26
          const newDocRef = apptsCollection.doc(docId);

          const newAppointment = {
            appointmentId: docId,
            displayId,
            clientId,
            clientName: clientName || "",
            appointmentDate,
            doctorName: doctorName || session.name || "",
            notes: notes || "",
            status: status || "Scheduled",
            createdBy,
            createdAt: new Date().toISOString(),
          };

          transaction.set(counterRef, { currentSequence: currentSeq }, { merge: true });
          // create() fails instead of silently overwriting if the ID already exists
          transaction.create(newDocRef, newAppointment);

          return { id: docId, ...newAppointment };
        });

        return res.status(201).json({
          message: "Appointment created successfully",
          id: appointmentData.id,
          appointment: appointmentData,
        });
      }

      // ───────────── UPDATE ─────────────
      case "PUT": {
        const { id } = body;

        if (!isValidDocId(id)) {
          return res.status(400).json({ message: "A valid appointment id is required." });
        }

        // Whitelist: the old code spread the whole body into update(), so a
        // client could overwrite createdBy, createdAt, clientId, appointmentId...
        const updates = {};
        for (const field of UPDATABLE_FIELDS) {
          if (body[field] !== undefined) updates[field] = body[field];
        }

        if (Object.keys(updates).length === 0) {
          return res.status(400).json({ message: "No updatable fields provided." });
        }

        if (updates.appointmentDate !== undefined && !getMMYY(updates.appointmentDate)) {
          return res.status(400).json({ message: "appointmentDate is not a valid date." });
        }

        const apptRef = apptsCollection.doc(id);
        const snap = await apptRef.get();
        if (!snap.exists) {
          return res.status(404).json({ message: "Appointment not found in your facility" });
        }

        updates.updatedBy = createdBy;
        updates.updatedAt = new Date().toISOString();
        await apptRef.update(updates);

        return res.status(200).json({ message: "Appointment updated successfully" });
      }

      // ───────────── DELETE ─────────────
      case "DELETE": {
        const { id } = req.query || {};

        if (!isValidDocId(id)) {
          return res.status(400).json({ message: "A valid appointment id is required." });
        }

        const apptRef = apptsCollection.doc(id);
        const snap = await apptRef.get();
        if (!snap.exists) {
          return res.status(404).json({ message: "Appointment not found in your facility" });
        }

        await apptRef.delete();
        return res.status(200).json({ message: "Appointment deleted successfully" });
      }

      default:
        res.setHeader("Allow", ["GET", "POST", "PUT", "DELETE"]);
        return res.status(405).json({ message: `Method ${method} Not Allowed` });
    }
  } catch (error) {
    console.error(`Appointments ${method} error:`, error);
    return res.status(500).json({ message: `Failed to process ${method} request.` });
  }
}