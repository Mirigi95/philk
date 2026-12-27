import { firestore } from "../_utilis/firebaseAdmin.js";
import { verifySession } from "../auth/verify.js";

const ALLOWED_ROLES = ["staff", "admin"];
const FIRESTORE_ALREADY_EXISTS = 6;

const isNonEmptyString = (v) => typeof v === "string" && v.trim().length > 0;

export default async function handler(req, res) {

    
 /* if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: `Method ${req.method} not allowed.` });
  } */

  const session = await verifySession(req, res);
  if (!session) return; // verifySession handles 401

  const clientId = session.clientId;
  const facility = session.facility;
  const actor = session.name || "System";
  const role = session.role.toLowerCase();


  if (!clientId) {
    return res.status(400).json({ error: "Missing tenant/client context on session." });
  }

  if (role !== "admin" && !session.admin) {
    return res.status(403).json({ error: "Forbidden: admin access required." });
  }

  const body = req.body || {};
  const { action } = body;
  if (req.method === "GET") {
  const snap = await firestore
    .collection("users")
    .where("clientId", "==", clientId)
    .get();

  const records = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  return res.status(200).json({ records });
}

  try {
    // Created inside the handler so a bad import/init can't break module load.
    const staffCollection = firestore.collection("users");

    switch (action) {
      // ───────────────────────── ADD ─────────────────────────
      case "add_staff": {
        const { uid, email, displayName, staffRole = "staff", phone } = body;

        if (!isNonEmptyString(uid) || !isNonEmptyString(email) || !isNonEmptyString(displayName)) {
          return res.status(400).json({ error: "uid, email, and displayName are required." });
        }

        if (!ALLOWED_ROLES.includes(staffRole)) {
          return res.status(400).json({ error: `Role must be one of: ${ALLOWED_ROLES.join(", ")}.` });
        }

        const now = new Date().toISOString();
        const staffDoc = {
          uid,
          clientId,
          facility,
          email: email.trim().toLowerCase(),
          displayName: displayName.trim(),
          role: staffRole,
          phone: isNonEmptyString(phone) ? phone.trim() : null,
          active: true,
          createdBy: actor,
          updatedBy: actor,
          createdAt: now,
          updatedAt: now,
        };

        try {
          // create() fails if the doc exists, so one tenant can't overwrite another's record.
          await staffCollection.doc(uid).create(staffDoc);
        } catch (err) {
          if (err?.code === FIRESTORE_ALREADY_EXISTS) {
            return res.status(409).json({ error: "A staff record for this user already exists." });
          }
          throw err;
        }

        return res.status(201).json({ staff: staffDoc });
      }

      // ───────────────────────── UPDATE ─────────────────────────
      case "update_staff": {
        const { uid, email, displayName, staffRole, phone, disabled } = body;

        if (!isNonEmptyString(uid)) {
          return res.status(400).json({ error: "uid is required." });
        }

        if (staffRole !== undefined && !ALLOWED_ROLES.includes(staffRole)) {
          return res.status(400).json({ error: `Role must be one of: ${ALLOWED_ROLES.join(", ")}.` });
        }

        if (email !== undefined && !isNonEmptyString(email)) {
          return res.status(400).json({ error: "email must be a non-empty string." });
        }

        if (displayName !== undefined && !isNonEmptyString(displayName)) {
          return res.status(400).json({ error: "displayName must be a non-empty string." });
        }

        const docRef = staffCollection.doc(uid);
        const snap = await docRef.get();
        if (!snap.exists || snap.data()?.clientId !== clientId) {
          return res.status(404).json({ error: "Staff member not found in this tenant." });
        }

        const updates = {
          updatedBy: actor,
          updatedAt: new Date().toISOString(),
        };
        if (email !== undefined) updates.email = email.trim().toLowerCase();
        if (displayName !== undefined) updates.displayName = displayName.trim();
        if (staffRole !== undefined) updates.role = staffRole;
        if (phone !== undefined) updates.phone = isNonEmptyString(phone) ? phone.trim() : null;
        if (disabled !== undefined) updates.active = !disabled;

        await docRef.update(updates);

        return res.status(200).json({ uid, updated: updates });
      }

      // ───────────────────────── DELETE ─────────────────────────
      case "del_staff": {
        const { uid } = body;

        if (!isNonEmptyString(uid)) {
          return res.status(400).json({ error: "uid is required." });
        }

        const docRef = staffCollection.doc(uid);
        const snap = await docRef.get();
        if (!snap.exists || snap.data()?.clientId !== clientId) {
          return res.status(404).json({ error: "Staff member not found in this tenant." });
        }

        await docRef.delete();

        return res.status(200).json({ deleted: true, uid });
      }

      default:
        return res.status(400).json({ error: `Unknown action: ${action}` });
    }
  } catch (error) {
    console.error("Staff handler error:", error);
    // Don't leak internal error details to the client.
    return res.status(500).json({ error: "Internal server error." });
  }
}