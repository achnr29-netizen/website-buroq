
const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");

// Memuat variabel dari .env jika tersedia (Node 20.6+ mendukung process.loadEnvFile)
const envPath = path.join(__dirname, ".env");
if (fs.existsSync(envPath) && typeof process.loadEnvFile === "function") {
  try {
    process.loadEnvFile(envPath);
  } catch {
    // Abaikan jika gagal memuat .env
  }
}

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const ADMIN_PIN = String(process.env.ADMIN_PIN || "buroq2025").trim();
const ADMIN_TOKEN_SECRET = String(
  process.env.ADMIN_TOKEN_SECRET || "buroq-secret-change-this-in-production"
);

const SUPABASE_URL = String(process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
const SUPABASE_SERVICE_ROLE_KEY = String(
  process.env.SUPABASE_SERVICE_ROLE_KEY || ""
).trim();
const SUPABASE_BUCKET = String(process.env.SUPABASE_BUCKET || "buroq-photos").trim();
const USE_SUPABASE = Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);

const PUBLIC_DIR = path.join(__dirname, "public");
const DATA_DIR = path.join(__dirname, "data");
const UPLOADS_DIR = path.join(__dirname, "uploads");
const DOCS_FILE = path.join(DATA_DIR, "docs.json");

const ALLOWED_CATEGORIES = new Set([
  "Pendidikan & Literasi",
  "Lingkungan & Sarana",
  "Sosial & Syiar Umat"
]);

const MIME_TO_EXT = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif"
};

if (!USE_SUPABASE) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  if (!fs.existsSync(DOCS_FILE)) {
    fs.writeFileSync(DOCS_FILE, JSON.stringify([], null, 2), "utf8");
  }
}

function normalizeDocRow(row = {}) {
  return {
    id: String(row.id || ""),
    title: String(row.title || ""),
    category: String(row.category || ""),
    date: String(row.date || ""),
    location: String(row.location || ""),
    image: String(row.image_url ?? row.image ?? ""),
    summary: String(row.summary || "")
  };
}

function readLocalDocs() {
  try {
    const raw = fs.readFileSync(DOCS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(normalizeDocRow) : [];
  } catch {
    return [];
  }
}

function writeLocalDocs(docs) {
  fs.writeFileSync(DOCS_FILE, JSON.stringify(docs, null, 2), "utf8");
}

function deleteLocalUploadByUrl(imageUrl) {
  if (!imageUrl || typeof imageUrl !== "string") return;
  if (!imageUrl.startsWith("/uploads/")) return;
  const filename = path.basename(imageUrl);
  const fullPath = path.join(UPLOADS_DIR, filename);
  if (fullPath.startsWith(UPLOADS_DIR) && fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch {
      // Abaikan jika gagal menghapus file lokal
    }
  }
}

function supabaseHeaders(extra = {}) {
  return {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    ...extra
  };
}

function extractStoragePathFromPublicUrl(imageUrl) {
  if (!imageUrl || !SUPABASE_URL) return null;
  const marker = `/storage/v1/object/public/${SUPABASE_BUCKET}/`;
  const idx = imageUrl.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(imageUrl.slice(idx + marker.length));
}

async function uploadPhotoToSupabase(file) {
  const ext = MIME_TO_EXT[file.mimetype] || ".jpg";
  const objectName = `docs/${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
  const uploadUrl = `${SUPABASE_URL}/storage/v1/object/${SUPABASE_BUCKET}/${encodeURI(
    objectName
  )}`;

  const res = await fetch(uploadUrl, {
    method: "POST",
    headers: supabaseHeaders({
      "Content-Type": file.mimetype || "application/octet-stream",
      "x-upsert": "true"
    }),
    body: file.buffer
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gagal mengunggah foto ke Supabase Storage: ${errText}`);
  }

  return `${SUPABASE_URL}/storage/v1/object/public/${SUPABASE_BUCKET}/${encodeURI(
    objectName
  )}`;
}

async function deletePhotoFromSupabase(imageUrl) {
  const objectPath = extractStoragePathFromPublicUrl(imageUrl);
  if (!objectPath) return;

  const delUrl = `${SUPABASE_URL}/storage/v1/object/${SUPABASE_BUCKET}/${encodeURI(
    objectPath
  )}`;
  try {
    await fetch(delUrl, {
      method: "DELETE",
      headers: supabaseHeaders()
    });
  } catch {
    // Abaikan jika file storage tidak ditemukan
  }
}

async function readSupabaseDocs() {
  const url = `${SUPABASE_URL}/rest/v1/docs?select=*&order=created_at.desc`;
  const res = await fetch(url, {
    headers: supabaseHeaders()
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gagal membaca data dari Supabase: ${errText}`);
  }
  const rows = await res.json();
  return Array.isArray(rows) ? rows.map(normalizeDocRow) : [];
}

async function insertSupabaseDoc(doc) {
  const url = `${SUPABASE_URL}/rest/v1/docs`;
  const res = await fetch(url, {
    method: "POST",
    headers: supabaseHeaders({
      "Content-Type": "application/json",
      Prefer: "return=representation"
    }),
    body: JSON.stringify({
      id: doc.id,
      title: doc.title,
      category: doc.category,
      date: doc.date,
      location: doc.location,
      image_url: doc.image,
      summary: doc.summary
    })
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gagal menyimpan dokumentasi ke Supabase: ${errText}`);
  }
}

async function updateSupabaseDoc(id, doc) {
  const url = `${SUPABASE_URL}/rest/v1/docs?id=eq.${encodeURIComponent(id)}`;
  const res = await fetch(url, {
    method: "PATCH",
    headers: supabaseHeaders({
      "Content-Type": "application/json",
      Prefer: "return=representation"
    }),
    body: JSON.stringify({
      title: doc.title,
      category: doc.category,
      date: doc.date,
      location: doc.location,
      image_url: doc.image,
      summary: doc.summary
    })
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gagal memperbarui dokumentasi di Supabase: ${errText}`);
  }
}

async function deleteSupabaseDocById(id) {
  const url = `${SUPABASE_URL}/rest/v1/docs?id=eq.${encodeURIComponent(id)}`;
  const res = await fetch(url, {
    method: "DELETE",
    headers: supabaseHeaders()
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gagal menghapus dokumentasi di Supabase: ${errText}`);
  }
}

async function clearSupabaseDocs() {
  const url = `${SUPABASE_URL}/rest/v1/docs?id=not.is.null`;
  const res = await fetch(url, {
    method: "DELETE",
    headers: supabaseHeaders()
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gagal mengosongkan data di Supabase: ${errText}`);
  }
}

async function getAllDocs() {
  if (USE_SUPABASE) return readSupabaseDocs();
  return readLocalDocs();
}

const storage = USE_SUPABASE
  ? multer.memoryStorage()
  : multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
      filename: (_req, file, cb) => {
        const ext = MIME_TO_EXT[file.mimetype] || ".jpg";
        const unique = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
        cb(null, unique);
      }
    });

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!MIME_TO_EXT[file.mimetype]) {
      return cb(new Error("Format foto tidak didukung. Gunakan JPG, PNG, WEBP, atau GIF."));
    }
    cb(null, true);
  }
});

function createAdminToken() {
  const payload = {
    role: "admin",
    exp: Date.now() + 1000 * 60 * 60 * 12
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto
    .createHmac("sha256", ADMIN_TOKEN_SECRET)
    .update(encodedPayload)
    .digest("base64url");
  return `${encodedPayload}.${signature}`;
}

function verifyAdminToken(token) {
  if (!token || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [encodedPayload, signature] = parts;

  const expectedSig = crypto
    .createHmac("sha256", ADMIN_TOKEN_SECRET)
    .update(encodedPayload)
    .digest("base64url");

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return false;

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8"));
    return payload.role === "admin" && typeof payload.exp === "number" && payload.exp > Date.now();
  } catch {
    return false;
  }
}

function requireAdmin(req, res, next) {
  const authHeader = String(req.headers.authorization || "");
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!verifyAdminToken(token)) {
    return res.status(401).json({ message: "Sesi admin tidak valid atau sudah berakhir." });
  }
  return next();
}

app.use(express.json());
app.use(express.static(PUBLIC_DIR));
if (!USE_SUPABASE) {
  app.use("/uploads", express.static(UPLOADS_DIR));
}

app.get("/admin", (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, "admin.html"));
});

app.post("/api/admin/login", (req, res) => {
  const pin = String(req.body?.pin || "").trim();
  if (!pin || pin !== ADMIN_PIN) {
    return res.status(401).json({ message: "PIN Admin salah." });
  }
  const token = createAdminToken();
  return res.json({ token, expiresInHours: 12 });
});

app.get("/api/admin/verify", requireAdmin, (_req, res) => {
  return res.json({ authenticated: true });
});

app.get("/api/docs", async (_req, res) => {
  try {
    const docs = await getAllDocs();
    return res.json(docs);
  } catch (err) {
    return res.status(500).json({ message: err.message || "Gagal memuat dokumentasi." });
  }
});

app.post("/api/docs", requireAdmin, (req, res) => {
  upload.single("photo")(req, res, async (err) => {
    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ message: "Ukuran foto maksimal 5 MB." });
    }
    if (err) {
      return res.status(400).json({ message: err.message || "Gagal mengunggah foto." });
    }

    const title = String(req.body?.title || "").trim();
    const category = String(req.body?.category || "").trim();
    const date = String(req.body?.date || "").trim();
    const location = String(req.body?.location || "").trim();
    const summary = String(req.body?.summary || "").trim();

    if (!title || !category || !date || !location || !summary) {
      if (!USE_SUPABASE && req.file) deleteLocalUploadByUrl(`/uploads/${req.file.filename}`);
      return res.status(400).json({ message: "Harap lengkapi seluruh kolom wajib (*)." });
    }

    if (!ALLOWED_CATEGORIES.has(category)) {
      if (!USE_SUPABASE && req.file) deleteLocalUploadByUrl(`/uploads/${req.file.filename}`);
      return res.status(400).json({ message: "Kategori pilar program tidak valid." });
    }

    try {
      let imageUrl = "";
      if (req.file) {
        imageUrl = USE_SUPABASE
          ? await uploadPhotoToSupabase(req.file)
          : `/uploads/${req.file.filename}`;
      }

      const newDoc = {
        id: `doc-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
        title,
        category,
        date,
        location,
        image: imageUrl,
        summary
      };

      if (USE_SUPABASE) {
        await insertSupabaseDoc(newDoc);
      } else {
        const docs = readLocalDocs();
        docs.unshift(newDoc);
        writeLocalDocs(docs);
      }

      const updatedDocs = await getAllDocs();
      return res.status(201).json({ message: "Dokumentasi tersimpan.", data: newDoc, docs: updatedDocs });
    } catch (saveErr) {
      return res.status(500).json({ message: saveErr.message || "Gagal menyimpan dokumentasi." });
    }
  });
});

app.put("/api/docs/:id", requireAdmin, (req, res) => {
  upload.single("photo")(req, res, async (err) => {
    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ message: "Ukuran foto maksimal 5 MB." });
    }
    if (err) {
      return res.status(400).json({ message: err.message || "Gagal mengunggah foto." });
    }

    const docId = String(req.params.id || "").trim();
    const title = String(req.body?.title || "").trim();
    const category = String(req.body?.category || "").trim();
    const date = String(req.body?.date || "").trim();
    const location = String(req.body?.location || "").trim();
    const summary = String(req.body?.summary || "").trim();
    const removeExistingPhoto = String(req.body?.removePhoto || "") === "true";

    if (!title || !category || !date || !location || !summary) {
      if (!USE_SUPABASE && req.file) deleteLocalUploadByUrl(`/uploads/${req.file.filename}`);
      return res.status(400).json({ message: "Harap lengkapi seluruh kolom wajib (*)." });
    }

    if (!ALLOWED_CATEGORIES.has(category)) {
      if (!USE_SUPABASE && req.file) deleteLocalUploadByUrl(`/uploads/${req.file.filename}`);
      return res.status(400).json({ message: "Kategori pilar program tidak valid." });
    }

    try {
      const docs = await getAllDocs();
      const index = docs.findIndex((d) => d.id === docId);
      if (index === -1) {
        if (!USE_SUPABASE && req.file) deleteLocalUploadByUrl(`/uploads/${req.file.filename}`);
        return res.status(404).json({ message: "Catatan dokumentasi tidak ditemukan." });
      }

      const existing = docs[index];
      let updatedImage = existing.image || "";

      if (req.file) {
        if (USE_SUPABASE) {
          await deletePhotoFromSupabase(existing.image);
          updatedImage = await uploadPhotoToSupabase(req.file);
        } else {
          deleteLocalUploadByUrl(existing.image);
          updatedImage = `/uploads/${req.file.filename}`;
        }
      } else if (removeExistingPhoto) {
        if (USE_SUPABASE) {
          await deletePhotoFromSupabase(existing.image);
        } else {
          deleteLocalUploadByUrl(existing.image);
        }
        updatedImage = "";
      }

      const updatedDoc = {
        ...existing,
        title,
        category,
        date,
        location,
        image: updatedImage,
        summary
      };

      if (USE_SUPABASE) {
        await updateSupabaseDoc(docId, updatedDoc);
      } else {
        docs[index] = updatedDoc;
        writeLocalDocs(docs);
      }

      const updatedDocs = await getAllDocs();
      return res.json({ message: "Perubahan berhasil disimpan.", data: updatedDoc, docs: updatedDocs });
    } catch (updErr) {
      return res.status(500).json({ message: updErr.message || "Gagal memperbarui dokumentasi." });
    }
  });
});

app.delete("/api/docs/:id", requireAdmin, async (req, res) => {
  const docId = String(req.params.id || "").trim();
  try {
    const docs = await getAllDocs();
    const target = docs.find((d) => d.id === docId);
    if (!target) {
      return res.status(404).json({ message: "Catatan dokumentasi tidak ditemukan." });
    }

    if (USE_SUPABASE) {
      await deletePhotoFromSupabase(target.image);
      await deleteSupabaseDocById(docId);
    } else {
      deleteLocalUploadByUrl(target.image);
      const filtered = docs.filter((d) => d.id !== docId);
      writeLocalDocs(filtered);
    }

    const updatedDocs = await getAllDocs();
    return res.json({ message: "Dokumentasi dihapus.", docs: updatedDocs });
  } catch (delErr) {
    return res.status(500).json({ message: delErr.message || "Gagal menghapus dokumentasi." });
  }
});

app.post("/api/docs/reset", requireAdmin, async (_req, res) => {
  try {
    if (USE_SUPABASE) {
      const docs = await readSupabaseDocs();
      for (const item of docs) {
        await deletePhotoFromSupabase(item.image);
      }
      await clearSupabaseDocs();
    } else {
      const docs = readLocalDocs();
      for (const item of docs) {
        deleteLocalUploadByUrl(item.image);
      }
      writeLocalDocs([]);
    }
    return res.json({ message: "Data dokumentasi dikosongkan.", docs: [] });
  } catch (rstErr) {
    return res.status(500).json({ message: rstErr.message || "Gagal mereset data." });
  }
});

app.listen(PORT, () => {
  console.log(`Server BUROQ berjalan di http://localhost:${PORT} (Storage: ${USE_SUPABASE ? "Supabase" : "Lokal"})`);
});