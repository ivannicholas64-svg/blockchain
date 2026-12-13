import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import db from "./db.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const localEnvPath = path.join(__dirname, ".env");
if (fs.existsSync(localEnvPath) && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(localEnvPath);
}

const app = express();
const PORT = Number(process.env.PORT || 3001);
const GEMINI_API_KEY = String(process.env.GEMINI_API_KEY || "").trim();
const GEMINI_MODEL = String(process.env.GEMINI_MODEL || "gemini-2.5-flash").trim();

const ADMIN_WALLETS = new Set(
  String(process.env.ADMIN_WALLETS || "")
    .split(",")
    .map((w) => w.trim())
    .filter(Boolean)
);

app.use(cors());
app.use(express.json({ limit: "6mb" }));

function resolveRole(req) {
  const walletHeader = String(req.headers["x-wallet-address"] || "").trim();
  const requestedRole = String(req.headers["x-role"] || "").trim().toLowerCase();
  const isDemoMode = process.env.NODE_ENV !== "production";

  if (walletHeader && ADMIN_WALLETS.has(walletHeader)) {
    return { role: "admin", wallet: walletHeader, source: "wallet" };
  }

  // Role switcher khusus mode pengembangan/demo Devnet
  if (isDemoMode && (requestedRole === "admin" || requestedRole === "inputter")) {
    return {
      role: requestedRole,
      wallet: walletHeader || null,
      source: "demo_switcher",
    };
  }

  return {
    role: "inputter",
    wallet: walletHeader || null,
    source: walletHeader ? "wallet_default" : "default",
  };
}

function requireAdmin(req, res, next) {
  const auth = resolveRole(req);
  req.authUser = auth;
  if (auth.role !== "admin") {
    return res.status(403).json({
      error: "Akses ditolak: tindakan validasi atau penolakan hanya untuk role admin.",
      role: auth.role,
    });
  }
  return next();
}

function parseParameters(raw) {
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return Array.isArray(raw) ? raw : [];
}

function ensureBatchExtraColumns() {
  try {
    const cols = db.prepare("PRAGMA table_info(batches)").all();
    const colNames = new Set(cols.map((c) => c.name));
    if (!colNames.has("wallet_address")) {
      db.exec("ALTER TABLE batches ADD COLUMN wallet_address TEXT");
    }
    if (!colNames.has("validated_by")) {
      db.exec("ALTER TABLE batches ADD COLUMN validated_by TEXT");
    }
    if (!colNames.has("validated_at")) {
      db.exec("ALTER TABLE batches ADD COLUMN validated_at TEXT");
    }
    if (!colNames.has("tx_signature")) {
      db.exec("ALTER TABLE batches ADD COLUMN tx_signature TEXT");
    }
    if (!colNames.has("proof_hash")) {
      db.exec("ALTER TABLE batches ADD COLUMN proof_hash TEXT");
    }
  } catch (err) {
    console.warn("Pengecekan kolom tambahan batches:", err?.message || err);
  }
}

ensureBatchExtraColumns();

app.get("/api/auth/role", (req, res) => {
  const auth = resolveRole(req);
  res.json({
    role: auth.role,
    wallet: auth.wallet,
    source: auth.source,
    adminCount: ADMIN_WALLETS.size,
  });
});

app.post("/api/tanya", async (req, res) => {
  try {
    const { pertanyaan, image } = req.body ?? {};
    const questionText = typeof pertanyaan === "string" ? pertanyaan.trim() : "";

    if (!questionText && !image?.base64) {
      return res.status(400).json({ error: "Pertanyaan atau foto wajib diisi." });
    }

    if (questionText.length > 500) {
      return res.status(400).json({ error: "Pertanyaan maksimal 500 karakter." });
    }

    if (!GEMINI_API_KEY) {
      return res.status(500).json({
        error:
          "GEMINI_API_KEY belum diatur di server/.env. Isi GEMINI_API_KEY lalu jalankan ulang npm run server.",
      });
    }

    const systemInstruction =
      "Kamu adalah asisten Tanya AI untuk platform CertiChain (verifikasi keaslian dan mutu beras lokal di atas Solana Devnet). " +
      "Jawab dalam bahasa Indonesia yang jelas, terstruktur, dan ringkas. " +
      "Selalu tekankan bahwa pengamatan AI bersifat indikatif awal dan bukan keputusan pengesahan resmi maupun hasil uji laboratorium.";

    const hasImage =
      image &&
      typeof image.base64 === "string" &&
      image.base64.trim().length > 0 &&
      typeof image.mimeType === "string" &&
      image.mimeType.startsWith("image/");

    const parts = [];
    if (hasImage) {
      parts.push({
        inlineData: {
          mimeType: image.mimeType,
          data: image.base64.trim(),
        },
      });
    }
    parts.push({
      text:
        questionText ||
        "Tolong bantu amati indikasi awal ciri fisik beras pada foto sampel ini.",
    });

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      GEMINI_MODEL
    )}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;

    const geminiRes = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemInstruction }],
        },
        contents: [
          {
            role: "user",
            parts,
          },
        ],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 700,
        },
      }),
    });

    const payload = await geminiRes.json().catch(() => ({}));

    if (!geminiRes.ok) {
      const apiErrMsg =
        payload?.error?.message || `Gemini API mengembalikan status ${geminiRes.status}`;
      console.error("Gemini API error:", apiErrMsg);
      return res.status(502).json({
        error: `Gagal memproses jawaban AI: ${apiErrMsg}`,
      });
    }

    const candidateParts = payload?.candidates?.[0]?.content?.parts || [];
    const jawaban = candidateParts
      .map((p) => (typeof p?.text === "string" ? p.text : ""))
      .join("")
      .trim();

    if (!jawaban) {
      return res.status(502).json({
        error: "Model AI tidak mengembalikan teks jawaban.",
      });
    }

    return res.json({ jawaban });
  } catch (err) {
    console.error("POST /api/tanya error:", err);
    return res.status(500).json({
      error: "Terjadi kesalahan internal saat menghubungi server AI.",
    });
  }
});

app.get("/api/batches", (_req, res) => {
  try {
    const rows = db.prepare("SELECT * FROM batches ORDER BY rowid DESC").all();
    const formatted = rows.map((row) => ({
      ...row,
      parameters: parseParameters(row.parameters),
    }));
    res.json(formatted);
  } catch (err) {
    console.error("GET /api/batches error:", err);
    res.status(500).json({ error: "Gagal mengambil data batches" });
  }
});

app.post("/api/batches", (req, res) => {
  try {
    const auth = resolveRole(req);
    const {
      id,
      variety = "Beras Lokal Uji",
      location = "",
      parameters = [],
      notes = "",
    } = req.body ?? {};

    if (!id || typeof id !== "string" || !id.trim()) {
      return res.status(400).json({ error: "ID batch wajib diisi." });
    }

    if (!location || typeof location !== "string" || !location.trim()) {
      return res.status(400).json({ error: "Lokasi asal batch wajib diisi." });
    }

    const cleanId = id.trim();
    const existing = db.prepare("SELECT id, status FROM batches WHERE id = ?").get(cleanId);
    if (existing && existing.status === "Terverifikasi") {
      return res.status(409).json({
        error: "Batch yang sudah Terverifikasi tidak boleh ditimpa ulang.",
      });
    }

    const status = "Menunggu Peninjauan";
    const paramsJson = JSON.stringify(Array.isArray(parameters) ? parameters : []);
    const createdAt = new Date().toISOString();

    db.prepare(
      `INSERT INTO batches (id, variety, location, status, parameters, notes, created_at, wallet_address)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         variety = excluded.variety,
         location = excluded.location,
         status = excluded.status,
         parameters = excluded.parameters,
         notes = excluded.notes,
         wallet_address = COALESCE(excluded.wallet_address, batches.wallet_address)`
    ).run(
      cleanId,
      String(variety).trim() || "Beras Lokal Uji",
      location.trim(),
      status,
      paramsJson,
      String(notes || "").trim(),
      createdAt,
      auth.wallet
    );

    res.status(201).json({
      id: cleanId,
      variety: String(variety).trim() || "Beras Lokal Uji",
      location: location.trim(),
      status,
      parameters: Array.isArray(parameters) ? parameters : [],
      notes: String(notes || "").trim(),
      created_at: createdAt,
      wallet_address: auth.wallet,
    });
  } catch (err) {
    console.error("POST /api/batches error:", err);
    res.status(500).json({ error: "Gagal menyimpan data batch" });
  }
});

app.post("/api/batches/:id/validate", requireAdmin, (req, res) => {
  try {
    const batchId = String(req.params.id || "").trim();
    const { decision, notes = "", txSignature = null } = req.body ?? {};

    if (!batchId) {
      return res.status(400).json({ error: "ID batch tidak valid." });
    }

    if (decision !== "approve" && decision !== "reject") {
      return res
        .status(400)
        .json({ error: "Keputusan validasi harus 'approve' atau 'reject'." });
    }

    const current = db.prepare("SELECT * FROM batches WHERE id = ?").get(batchId);
    if (!current) {
      return res.status(404).json({ error: "Data batch tidak ditemukan." });
    }

    if (current.status === "Terverifikasi" && decision === "approve") {
      return res.status(409).json({
        error: "Batch ini sudah Terverifikasi dan tidak dapat divalidasi ulang.",
        batch: {
          ...current,
          parameters: parseParameters(current.parameters),
        },
      });
    }

    const validatorId = req.authUser.wallet || "admin-demo";
    const validatedAt = new Date().toISOString();
    const mergedNotes = String(notes || current.notes || "").trim();

    if (decision === "reject") {
      const nextStatus = "Perlu Revisi";
      db.prepare(
        `UPDATE batches
         SET status = ?, notes = ?, validated_by = ?, validated_at = ?
         WHERE id = ?`
      ).run(nextStatus, mergedNotes, validatorId, validatedAt, batchId);

      const updated = db.prepare("SELECT * FROM batches WHERE id = ?").get(batchId);
      return res.json({
        message: "Status batch diperbarui menjadi Perlu Revisi (off-chain, tanpa transaksi).",
        batch: {
          ...updated,
          parameters: parseParameters(updated.parameters),
        },
      });
    }

    const nextStatus = "Terverifikasi";
    const proofHash = crypto
      .createHash("sha256")
      .update(`${batchId}|${current.variety}|${current.location}|${validatedAt}`)
      .digest("hex");
    const cleanSig =
      typeof txSignature === "string" && txSignature.trim()
        ? txSignature.trim()
        : current.tx_signature || null;

    db.prepare(
      `UPDATE batches
       SET status = ?, notes = ?, validated_by = ?, validated_at = ?, tx_signature = ?, proof_hash = ?
       WHERE id = ?`
    ).run(nextStatus, mergedNotes, validatorId, validatedAt, cleanSig, proofHash, batchId);

    const updated = db.prepare("SELECT * FROM batches WHERE id = ?").get(batchId);
    return res.json({
      message: "Batch berhasil divalidasi dan bukti hash siap/tercatat.",
      proofHash,
      batch: {
        ...updated,
        parameters: parseParameters(updated.parameters),
      },
    });
  } catch (err) {
    console.error("POST /api/batches/:id/validate error:", err);
    res.status(500).json({ error: "Gagal memproses validasi batch." });
  }
});

app.listen(PORT, () => {
  console.log(`CertiChain API running at http://localhost:${PORT}`);
});