import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_utilis/firebaseAdmin.js";
import { verifySession } from "../auth/verify.js";

const ALLOWED_ROLES = [
  "admin",
  "doctor",
  "clinical_officer",
  "nurse",
  "pharmacist",
  "lab_technician",
  "receptionist",
  "cashier",
  "staff",
];
const FIRESTORE_ALREADY_EXISTS = 6;

const isNonEmptyString = (v) => typeof v === "string" && v.trim().length > 0;

export default async function handler(req, res) {
  const session = await verifySession(req, res);
  if (!session) return; // verifySession handles 401

  const clientId = session.clientId;
  const facility = session.facility || "";
  const actor = session.name || "System";
  const role = session.role.toLowerCase();


  if (!clientId) {
    return res.status(400).json({ error: "Missing tenant/client context on session." });
  }
  if (role !== "admin" && !session.admin) {
    return res.status(403).json({ error: "Forbidden: admin access required." });
  }

  const body = req.body || {};
  const action =
    req.query?.type ||
    req.body?.action ||
    req.body?.type;



  try {
    // Created inside the handler so a bad import/init can't break module load.
    const staffCollection = firestore.collection("users");
    const staffInfo = firestore.collection("facility").doc(clientId).collection("staff");


    switch (action) {
      case "my_staff": {
        const snap = await staffCollection
          .where("clientId", "==", clientId)
          .get();

        const records = snap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));

        return res.status(200).json({ records });
      }
      // ───────────────────────── ADD ─────────────────────────
      case "add_staff": {
        const { uid, email, displayName, staffRole = "staff", department, phone } = body;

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
          department: department,
          phone: isNonEmptyString(phone) ? phone.trim() : null,
          active: true,
          createdBy: actor,
          updatedBy: actor,
          createdAt: now,
          updatedAt: now,
        };

        const batch = firestore.batch();
        batch.create(staffCollection.doc(uid), staffDoc);
        batch.create(staffInfo.doc(uid), staffDoc);

        try {
          // create() fails if either doc exists, and then nothing is written
          await batch.commit();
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

      case "add_stock": {
        const {
          sku = "",
          name,
          genericName = "",
          category = "General",
          dosageForm = "Tablet",
          batchNo = "",
          expiryDate = "",
          quantity = 0,
          reorderLevel = 10,
          unitCost = 0,
          unitPrice = 0,
          taxable = false,
        } = req.body || {};

        if (!name || !String(name).trim()) {
          return res.status(400).json({
            message: "Medication name is required.",
          });
        }

        const now = FieldValue.serverTimestamp();

        const stockDoc = {
          clientId,
          sku: String(sku).trim(),
          name: String(name).trim(),
          genericName: String(genericName).trim(),
          category: String(category).trim(),
          dosageForm: String(dosageForm).trim(),
          batchNo: String(batchNo).trim(),
          expiryDate: expiryDate ? String(expiryDate).slice(0, 10) : "",
          quantity: Math.max(0, Number(quantity) || 0),
          reorderLevel: Math.max(0, Number(reorderLevel) || 0),
          unitCost: Math.max(0, Number(unitCost) || 0),
          unitPrice: Math.max(0, Number(unitPrice) || 0),
          taxable: Boolean(taxable),
          createdBy: session.name || "system",
          createdAt: now,
          updatedAt: now,
        };

        const ref = firestore
          .collection("facility")
          .doc(clientId)
          .collection("pharmacy")
          .doc();

        await ref.create(stockDoc);

        return res.status(201).json({
          id: ref.id,
          item: {
            id: ref.id,
            ...stockDoc,
          },
          message: "Stock item added successfully.",
        });
      }

      case "updateStock": {
        if (!["PUT", "PATCH"].includes(req.method)) {
          return res.status(405).json({ message: "Method not allowed." });
        }

        const body = req.body || {};
        const stockId = String(req.query?.id || body.id || "").trim();

        if (!stockId) {
          return res.status(400).json({ message: "Stock ID is required." });
        }

        const stockRef = firestore
          .collection("facility")
          .doc(clientId)
          .collection("pharmacy")
          .doc(stockId);

        try {
          const snap = await stockRef.get();

          if (!snap.exists) {
            return res.status(404).json({ message: "Stock item not found." });
          }

          const current = snap.data();

          if (current.clientId !== clientId) {
            return res.status(403).json({ message: "Unauthorized stock access." });
          }

          const allowedFields = [
            "sku",
            "name",
            "genericName",
            "category",
            "dosageForm",
            "batchNo",
            "expiryDate",
            "quantity",
            "reorderLevel",
            "unitCost",
            "unitPrice",
            "taxable",
          ];

          const updates = {};

          for (const field of allowedFields) {
            if (body[field] !== undefined) {
              updates[field] = body[field];
            }
          }

          if (updates.name !== undefined) {
            updates.name = String(updates.name).trim();

            if (!updates.name) {
              return res.status(400).json({
                message: "Medication name is required.",
              });
            }
          }

          if (updates.expiryDate !== undefined) {
            updates.expiryDate = updates.expiryDate
              ? String(updates.expiryDate).slice(0, 10)
              : "";
          }

          for (const field of [
            "quantity",
            "reorderLevel",
            "unitCost",
            "unitPrice",
          ]) {
            if (updates[field] !== undefined) {
              const value = Number(updates[field]);

              if (!Number.isFinite(value) || value < 0) {
                return res.status(400).json({
                  message: `Invalid ${field}.`,
                });
              }

              if (field === "quantity" || field === "reorderLevel") {
                if (!Number.isSafeInteger(value)) {
                  return res.status(400).json({
                    message: `${field} must be a whole number.`,
                  });
                }
              }

              updates[field] = value;
            }
          }

          if (updates.taxable !== undefined) {
            if (typeof updates.taxable !== "boolean") {
              return res.status(400).json({
                message: "Invalid taxable value.",
              });
            }
          }

          for (const field of [
            "sku",
            "genericName",
            "category",
            "dosageForm",
            "batchNo",
          ]) {
            if (updates[field] !== undefined) {
              updates[field] = String(updates[field]).trim();
            }
          }

          updates.updatedAt = FieldValue.serverTimestamp();

          await stockRef.update(updates);

          const updatedSnap = await stockRef.get();

          return res.status(200).json({
            id: stockId,
            item: {
              id: stockId,
              ...updatedSnap.data(),
            },
            message: "Stock item updated successfully.",
          });

        } catch (error) {
          console.error("Update stock error:", error);

          return res.status(500).json({
            message: "Failed to update stock.",
          });
        }
      }

      case "list_stock": {
        // const clientId = req.user?.clientId || req.query?.clientId;
        const category = req.query?.category;

        let query = firestore.collection("facility")
          .doc(clientId)
          .collection("pharmacy");

        if (clientId) {
          query = query.where("clientId", "==", clientId);
        }
        if (category && category !== "ALL") {
          query = query.where("category", "==", category);
        }

        const snapshot = await query.orderBy("name", "asc").get();

        const records = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));

        return res.status(200).json({
          records,
          count: records.length,
        });
      }

      case "checkout": {
        if (req.method !== "POST") {
          return res.status(405).json({ message: "Method not allowed." });
        }

        const body = req.body || {};

        if (!clientId) {
          return res.status(403).json({ message: "Facility scope required." });
        }

        const rawItems = Array.isArray(body.items) ? body.items : [];

        if (!rawItems.length) {
          return res.status(400).json({ message: "Cannot checkout an empty cart." });
        }

        const requestedByStockId = new Map();

        for (const item of rawItems) {
          const stockId = String(item?.stockId || item?.id || "").trim();
          const qty = Number(item?.qty);

          if (!stockId || !Number.isSafeInteger(qty) || qty <= 0) {
            return res.status(400).json({
              message: "Each item requires a valid stock ID and positive whole-number quantity.",
            });
          }

          requestedByStockId.set(
            stockId,
            (requestedByStockId.get(stockId) || 0) + qty
          );
        }

        const cashierUid = session.uid || session.email || "unknown";
        const patientId = body.patientId ? String(body.patientId).trim() : null;
        const paymentMethod = String(body.paymentMethod || "M-Pesa").trim();
        const requestedDiscount = Number(body.discount || 0);
        const applyVat = Boolean(body.applyVat);

        if (!Number.isFinite(requestedDiscount) || requestedDiscount < 0) {
          return res.status(400).json({ message: "Invalid discount." });
        }

        const saleRef = firestore.collection("facility").doc(clientId).collection("pharmacy_sales").doc();

        try {
          const saleRecord = await firestore.runTransaction(async (tx) => {
            const stockEntries = Array.from(requestedByStockId.entries());

            const stockRefs = stockEntries.map(([stockId]) =>
              firestore
                .collection("facility")
                .doc(clientId)
                .collection("pharmacy")
                .doc(stockId)
            );

            const stockSnaps = await Promise.all(
              stockRefs.map((ref) => tx.get(ref))
            );

            const lineItems = [];

            for (let i = 0; i < stockEntries.length; i++) {
              const [stockId, qty] = stockEntries[i];
              const snap = stockSnaps[i];

              if (!snap.exists) {
                throw Object.assign(new Error("Stock item not found."), {
                  statusCode: 404,
                });
              }

              const data = snap.data() || {};

              if (data.clientId !== clientId) {
                throw Object.assign(
                  new Error("Stock item does not belong to this facility."),
                  { statusCode: 403 }
                );
              }

              const currentQty = Number(data.quantity) || 0;

              if (currentQty < qty) {
                throw Object.assign(
                  new Error(
                    `Insufficient stock for ${data.name}. Available: ${currentQty}.`
                  ),
                  { statusCode: 409 }
                );
              }

              const unitPrice = Math.max(0, Number(data.unitPrice) || 0);
              const unitCost = Math.max(0, Number(data.unitCost) || 0);
              const taxable = applyVat || Boolean(data.taxable);
              const lineTotal = Number((qty * unitPrice).toFixed(2));

              lineItems.push({
                stockId,
                sku: data.sku || "",
                name: data.name || "",
                batchNo: data.batchNo || "",
                qty,
                unitCost,
                unitPrice,
                taxable,
                lineTotal,
              });

              tx.update(snap.ref, {
                quantity: currentQty - qty,
                updatedAt: FieldValue.serverTimestamp(),
              });
            }

            const subtotal = Number(
              lineItems.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2)
            );

            const vatBase = lineItems.reduce(
              (sum, item) => item.taxable ? sum + item.lineTotal : sum,
              0
            );

            const vat = Number((vatBase * 0.16).toFixed(2));

            const discount = Number(
              Math.min(subtotal, requestedDiscount).toFixed(2)
            );

            const total = Number(
              Math.max(0, subtotal + vat - discount).toFixed(2)
            );

            const receiptNo = `RX-${saleRef.id.slice(-6).toUpperCase()}`;

            const sale = {
              receiptNo,
              clientId,
              cashierUid,
              cashierName: session.name || "",
              patientId,
              paymentMethod,
              paymentReference: body.paymentReference
                ? String(body.paymentReference).trim()
                : null,
              items: lineItems,
              subtotal,
              vat,
              discount,
              total,
              status: "completed",
              createdAt: FieldValue.serverTimestamp(),
            };

            tx.set(saleRef, sale);

            return { id: saleRef.id, ...sale };
          });

          return res.status(201).json({
            id: saleRecord.id,
            receiptNo: saleRecord.receiptNo,
            sale: saleRecord,
            message: "Checkout completed.",
          });

        } catch (error) {
          console.error("Checkout error:", error);

          return res.status(error.statusCode || 500).json({
            message: error.statusCode
              ? error.message
              : "Checkout failed.",
          });
        }
      }

      case "list_sales": {
        if (req.method !== "GET") {
          return res.status(405).json({ message: "Method not allowed." });
        }


        if (!clientId) {
          return res.status(400).json({ message: "Facility/client scope is required." });
        }

        const startDate = req.query?.startDate ? new Date(String(req.query.startDate)) : null;
        const endDate = req.query?.endDate ? new Date(String(req.query.endDate)) : null;
        const paymentMethod = req.query?.paymentMethod && req.query.paymentMethod !== "ALL"
          ? String(req.query.paymentMethod)
          : null;

        let query = firestore.collection("facility").doc(clientId)
          .collection("pharmacy_sales")
          .where("clientId", "==", clientId);

        if (startDate && !Number.isNaN(startDate.getTime())) {
          query = query.where(
            "createdAt",
            ">=",
            Timestamp.fromDate(startDate)
          );
        }
        if (endDate && !Number.isNaN(endDate.getTime())) {
          query = query.where(
            "createdAt",
            "<=",
            Timestamp.fromDate(endDate)
          );
        }

        const snap = await query.orderBy("createdAt", "desc").limit(500).get();

        const sales = snap.docs
          .map((doc) => {
            const data = doc.data() || {};
            const createdIso = data.createdAt?.toDate
              ? data.createdAt.toDate().toISOString()
              : data.createdAt || null;
            return {
              id: doc.id,
              ...data,
              createdAt: createdIso,
            };
          })
          .filter((row) => (paymentMethod ? row.paymentMethod === paymentMethod : true));

        const summary = sales.reduce(
          (acc, row) => {
            const total = Number(row.total) || 0;
            const vat = Number(row.vat) || 0;
            const discount = Number(row.discount) || 0;
            const method = row.paymentMethod || "Other";

            acc.count += 1;
            acc.grossSales += total;
            acc.vatTotal += vat;
            acc.discountTotal += discount;
            acc.byMethod[method] = Number(((acc.byMethod[method] || 0) + total).toFixed(2));
            return acc;
          },
          { count: 0, grossSales: 0, vatTotal: 0, discountTotal: 0, byMethod: {} }
        );

        return res.status(200).json({
          sales,
          summary: {
            ...summary,
            grossSales: Number(summary.grossSales.toFixed(2)),
            vatTotal: Number(summary.vatTotal.toFixed(2)),
            discountTotal: Number(summary.discountTotal.toFixed(2)),
          },
        });
      }

      case "close_of_day": {
        if (req.method !== "POST") {
          return res.status(405).json({ message: "Method not allowed." });
        }

        //const body = req.body && typeof req.body === "object" ? req.body : {};
        console.log(clientId);

        if (!clientId) {
          return res.status(400).json({ message: "Facility/client scope is required." });
        }

        // Expect YYYY-MM-DD in local clinic date (e.g. 2026-12-28)
        const dateKey = String(body.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
        const startOfDay = new Date(`${dateKey}T00:00:00.000Z`);
        const endOfDay = new Date(`${dateKey}T23:59:59.999Z`);

        if (Number.isNaN(startOfDay.getTime())) {
          return res.status(400).json({ message: "Invalid date format (use YYYY-MM-DD)." });
        }

        const reportId = `${clientId}_${dateKey}`;
        const reportRef = firestore.collection("facility").doc(clientId).collection("pharmacy_z_reports").doc(reportId);

        const existing = await reportRef.get();
        if (existing.exists && !body.forceReclose) {
          return res.status(409).json({
            message: `Close-of-day already recorded for ${dateKey}.`,
            report: { id: existing.id, ...existing.data() },
          });
        }

        const snap = await firestore.collection("facility").doc(clientId)
          .collection("pharmacy_sales")
          .where("clientId", "==", clientId)
          .where("createdAt", ">=", Timestamp.fromDate(startOfDay))
          .where("createdAt", "<=", Timestamp.fromDate(endOfDay))
          .get();

        const breakdown = {
          "M-Pesa": 0,
          Cash: 0,
          "Insurance / SHA": 0,
          Card: 0,
          Other: 0,
        };

        let subtotal = 0;
        let vatTotal = 0;
        let discountTotal = 0;
        let grandTotal = 0;

        for (const doc of snap.docs) {
          const s = doc.data() || {};
          const method = Object.prototype.hasOwnProperty.call(breakdown, s.paymentMethod)
            ? s.paymentMethod
            : "Other";
          const total = Number(s.total) || 0;
          breakdown[method] += total;
          subtotal += Number(s.subtotal) || 0;
          vatTotal += Number(s.vat) || 0;
          discountTotal += Number(s.discount) || 0;
          grandTotal += total;
        }

        const countedCash =
          body.countedCash !== undefined && body.countedCash !== ""
            ? Number(body.countedCash)
            : null;
        const cashVariance =
          countedCash !== null && !Number.isNaN(countedCash)
            ? Number((countedCash - breakdown.Cash).toFixed(2))
            : null;

        const reportDoc = {
          reportId,
          clientId,
          date: dateKey,
          txCount: snap.size,
          subtotal: Number(subtotal.toFixed(2)),
          vatTotal: Number(vatTotal.toFixed(2)),
          discountTotal: Number(discountTotal.toFixed(2)),
          grandTotal: Number(grandTotal.toFixed(2)),
          breakdown: Object.fromEntries(
            Object.entries(breakdown).map(([k, v]) => [k, Number(v.toFixed(2))])
          ),
          countedCash,
          cashVariance,
          notes: body.notes ? String(body.notes).trim() : "",
          closedBy: req.user?.email || req.user?.uid || "system",
          closedAt: FieldValue.serverTimestamp(),
        };

        await reportRef.set(reportDoc, { merge: true });

        return res.status(201).json({
          id: reportRef.id,
          report: reportDoc,
          message: `Close-of-day Z-report saved for ${dateKey}.`,
        });
      }

      case "info": {
        if (req.method !== "GET") {
          return res.status(405).json({ message: "Method not allowed." });
        }



        const ourInfo = firestore.collection("facility").doc(clientId);
        const snap = await ourInfo.get();

        if (!snap.exists) {
          return res.status(404).json({ message: "Facility info not found." });
        }

        return res.status(200).json({
          info: { id: snap.id, ...snap.data() },
        });
      }

      case "update_info": {
        if (
          req.method !== "PUT" &&
          req.method !== "PATCH" &&
          req.method !== "POST"
        ) {
          return res.status(405).json({ message: "Method not allowed." });
        }


        const body = req.body && typeof req.body === "object" ? req.body : {};
        const updates = {};

        if (typeof body.clinicName === "string") updates.clinicName = body.clinicName.trim();
        if (typeof body.name === "string") updates.name = body.name.trim();
        if (typeof body.regNo === "string") updates.regNo = body.regNo.trim();
        if (typeof body.phoneNo === "string") updates.phoneNo = body.phoneNo.trim();
        if (typeof body.email === "string") updates.email = body.email.trim().toLowerCase();
        if (typeof body.address === "string") updates.address = body.address.trim();
        if (typeof body.footerNote === "string") updates.footerNotes = body.footerNote.trim();

        if (Object.keys(updates).length === 0) {
          return res
            .status(400)
            .json({ message: "No valid clinic fields provided to update." });
        }

        const ourInfo = firestore.collection("facility").doc(clientId);
        await ourInfo.set(
          {
            ...updates,
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );

        return res.status(200).json({
          success: true,
          message: "Facility info updated.",
          info: { id: clientId, ...updates },
        });
      }


      case "add_service": {
        if (req.method !== "POST") {
          return res.status(405).json({ message: "Method not allowed." });
        }

        const body = req.body && typeof req.body === "object" ? req.body : {};

        const type = body.label || "service_charges";


        const name = String(body.name || "").trim();
        const category = String(body.category || "").trim();
        const price = Number(body.price);

        if (!name || name.length > 150) {
          return res.status(400).json({
            message: "Charge name is required and must not exceed 150 characters.",
          });
        }

        if (body.price === undefined || body.price === null ||
          String(body.price).trim() === "" ||
          !Number.isFinite(price) || price < 0) {
          return res.status(400).json({
            message: "Price must be a valid non-negative number.",
          });
        }

        if (body.active !== undefined && typeof body.active !== "boolean") {
          return res.status(400).json({
            message: "Active must be a boolean.",
          });
        }

        const now = FieldValue.serverTimestamp();
        const docRef = firestore.collection("facility").doc(clientId).collection("service_fee").doc();

        const payload = {
          name,
          category,
          price: Number(price.toFixed(2)),
          active: body.active ?? true,
          type,
          clientId,
          createdBy: session.uid,
          createdAt: now,
          updatedAt: now,
        };

        await docRef.create(payload);
        const saved = await docRef.get();

        return res.status(201).json({
          success: true,
          item: saved,
        });
      }


      case "list_service": {
        if (req.method !== "GET") {
          return res.status(405).json({ message: "Method not allowed." });
        }

        const type = String(req.query?.label || "service_charges").toLocaleLowerCase();
        console.log(type);


        const category = String(req.query?.category || "").trim();
        const search = String(req.query?.search || "").trim().toLowerCase();
        const activeOnly = req.query?.active === "true";

        let query = firestore.collection("facility").doc(clientId).collection("service_fee");

        if (type) {
          query = query.where("type", "==", type);
        }
        if (activeOnly) {
          query = query.where("active", "==", true);
        }

        if (category) {
          query = query.where("category", "==", category);
        }

        const snapshot = await query.get();

        let items = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));

        // Optional name search
        if (search) {
          items = items.filter((item) =>
            String(item.name || "").toLowerCase().includes(search)
          );
        }

        // Sort alphabetically
        items.sort((a, b) =>
          String(a.name || "").localeCompare(String(b.name || ""))
        );

        return res.status(200).json({
          success: true,
          count: items.length,
          items,
        });
      }



      case "update_service": {
        if (req.method !== "PUT" && req.method !== "PATCH") {
          return res.status(405).json({ message: "Method not allowed." });
        }

        const body = req.body && typeof req.body === "object" ? req.body : {};
        const id = String(body.id || req.query?.id || "").trim();

        if (!id || id.includes("/")) {
          return res.status(400).json({ message: "Invalid charge id." });
        }

        const docRef = firestore
          .collection("facility")
          .doc(clientId)
          .collection("service_fee")
          .doc(id);

        const existing = await docRef.get();

        if (!existing.exists || existing.data()?.clientId !== clientId) {
          return res.status(404).json({ message: "Charge item not found." });
        }

        const updates = {
          updatedAt: FieldValue.serverTimestamp(),
          updatedBy: session.uid,
        };

        if (body.name !== undefined) {
          const name = String(body.name || "").trim();

          if (!name || name.length > 150) {
            return res.status(400).json({
              message: "Charge name is invalid.",
            });
          }

          updates.name = name;
        }

        if (body.category !== undefined) {
          updates.category = String(body.category || "").trim();
        }

        if (body.price !== undefined) {
          const price = Number(body.price);

          if (
            String(body.price).trim() === "" ||
            !Number.isFinite(price) ||
            price < 0
          ) {
            return res.status(400).json({
              message: "Price must be a valid non-negative number.",
            });
          }

          updates.price = Number(price.toFixed(2));
        }

        if (body.active !== undefined) {
          if (typeof body.active !== "boolean") {
            return res.status(400).json({
              message: "Active must be a boolean.",
            });
          }

          updates.active = body.active;
        }

        if (Object.keys(updates).length === 2) {
          return res.status(400).json({
            message: "No fields provided for update.",
          });
        }

        await docRef.update(updates);

        const updated = await docRef.get();

        return res.status(200).json({
          success: true,
          item: {
            id: updated.id,
            ...updated.data(),
          },
        });
      }



      case "delete_service": {
        if (req.method !== "DELETE") {
          return res.status(405).json({ message: "Method not allowed." });
        }

        const id = String(req.query?.id || req.body?.id || "").trim();
        console.log("DELETE ID:", req.method?.id, "id", id);

        if (!id || id.includes("/")) {
          return res.status(400).json({
            message: "Invalid charge id.",
          });
        }

        const docRef = firestore
          .collection("facility")
          .doc(clientId)
          .collection("service_fee")
          .doc(id);

        const existing = await docRef.get();

        if (!existing.exists || existing.data()?.clientId !== clientId) {
          return res.status(404).json({
            message: "Charge item not found.",
          });
        }

        await docRef.delete();

        return res.status(200).json({
          success: true,
          id,
          message: "Service charge deleted successfully.",
        });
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