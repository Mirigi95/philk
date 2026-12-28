// api/auth/onboard.js
import { FieldValue } from "firebase-admin/firestore";
import { auth, firestore } from "../_utilis/firebaseAdmin.js";

const PLAN_PRICES = {
  starter: 2500,
  pro: 5000,
};

function twoDigitYear(date = new Date()) {
  return String(date.getFullYear()).slice(-2);
}

// Firestore document IDs cannot contain "/"
function toClinicDocId(clientId) {
  return String(clientId).replace(/\//g, "_");
}

async function allocateClinicId(tx) {
  const yy = twoDigitYear();
  const counterRef = firestore.collection("counters").doc(`clinic_id_${yy}`);
  const counterSnap = await tx.get(counterRef);

  const lastSeq = counterSnap.exists
    ? Number(counterSnap.data()?.lastSeq) || 2000
    : 2000;
  const nextSeq = Math.max(2001, lastSeq + 1);

  tx.set(
    counterRef,
    {
      year: yy,
      lastSeq: nextSeq,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  return `migad/${yy}/${nextSeq}`;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ message: "Method not allowed" });
  }

  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Missing or malformed token" });
  }

  try {
    const token = header.split("Bearer ")[1]?.trim();
    const decoded = await auth.verifyIdToken(token);
    const uid = decoded.uid;

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const clinicName = String(body.clinicName || "").trim();
    const address = String(body.address || "").trim();
    const phoneNo = String(body.phoneNo || "").trim();
    const regNo = String(body.regNo || "").trim();
    const adminName = String(body.name || body.adminName || clinicName).trim();
    const email = String(body.email || decoded.email || "").trim().toLowerCase();
    const planId = PLAN_PRICES[body.planId] ? body.planId : "starter";

    if (!clinicName || !address || !phoneNo || !regNo || !email) {
      return res.status(400).json({
        message: "clinicName, address, phoneNo, regNo, and email are required",
      });
    }

    const expectedAmount = PLAN_PRICES[planId];
    const now = FieldValue.serverTimestamp();
    const userRef = firestore.collection("users").doc(uid);

    // Everything using `tx` MUST live inside this callback
    const result = await firestore.runTransaction(async (tx) => {
      const existingUser = await tx.get(userRef);
      if (existingUser.exists) {
        const existing = existingUser.data() || {};
        return {
          alreadyExists: true,
          role: existing.role || "Admin",
          clientId: existing.clientId,
          facility: existing.facility || existing.clinicName || "",
          name: existing.name || existing.fullName || "",
          subscriptionStatus: existing.subscriptionStatus || "PENDING_PAYMENT",
        };
      }

      const generatedId = await allocateClinicId(tx);
      const clinicDocId = toClinicDocId(generatedId); // "migad_26_2001"
      const clinicRef = firestore.collection("facility").doc(clinicDocId);

      tx.set(clinicRef, {
        clientId: generatedId, // "migad/26/2001"
        clinicDocId,
        clinicName,
        address,
        phoneNo,
        regNo,
        email,
        planId,
        subscriptionAmount: expectedAmount,
        subscriptionStatus: "PENDING_PAYMENT",
        status: "PENDING_PAYMENT",
        ownerUid: uid,
        createdAt: now,
        updatedAt: now,
      });

      tx.set(userRef, {
        uid,
        email,
        name: adminName,
        fullName: adminName,
        role: "Admin",
        clientId: generatedId,
        clinicDocId,
        facility: clinicName,
        phoneNo,
        regNo,
        subscriptionStatus: "PENDING_PAYMENT",
        createdAt: now,
        updatedAt: now,
      });

      tx.set(clinicRef.collection("staff").doc(uid), {
        uid,
        email,
        name: adminName,
        role: "Admin",
        phoneNo,
        status: "ACTIVE",
        joinedAt: now,
      });

      return {
        alreadyExists: false,
        role: "Admin",
        clientId: generatedId,
        facility: clinicName,
        name: adminName,
        subscriptionStatus: "PENDING_PAYMENT",
      };
    });

    return res.status(result.alreadyExists ? 200 : 201).json({
      success: true,
      message: result.alreadyExists
        ? "Account already onboarded"
        : "Clinic created. Complete payment to unlock the dashboard.",
      role: result.role,
      clientId: result.clientId,
      facility: result.facility,
      name: result.name,
      subscriptionStatus: result.subscriptionStatus,
    });
  } catch (err) {
    return res.status(500).json({
      message: err.message || "Onboarding failed",
      error: err.message,
    });
  }
}