import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import "dotenv/config";

function initFirebaseAdmin() {
  if (getApps().length) return;

  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) {
    throw new Error("Missing FIREBASE_SERVICE_ACCOUNT environment variable.");
  }

  const serviceAccount = JSON.parse(
    Buffer.from(raw, "base64").toString("utf8")
  );

  initializeApp({
    credential: cert(serviceAccount),
    databaseURL: "https://philcare-k-default-rtdb.firebaseio.com",
  });
}

initFirebaseAdmin();

const auth = getAuth();
const firestore = getFirestore();

export { auth, firestore };