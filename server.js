require("dotenv").config();
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const ADMIN_PIN = process.env.ADMIN_PIN || "buroq2025";
const TOKEN_SECRET =
  process.env.ADMIN_TOKEN_SECRET ||
  crypto.randomBytes(32).toString("hex");

const DATA_DIR = path.join(__dirname, "data");
const UPLOADS_DIR = path.join(__dirname, "uploads");
const PUBLIC_DIR = path.join(__dirname, "public");
const DB_FILE = path.join(DATA_DIR, "docs.json");

const ALLOWED_CATEGORIES = new Set([
  "Pendidikan & Literasi",
  "Lingkungan & Sarana",
  "Sosial & Syiar Umat"
]);

const DEFAULT_DOCS = [];

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(PUBLIC_DIR, { recursive: true });

if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULT_DOCS, null, 2), "utf8");
}

function readDocs() {
  try {
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [...DEFAULT_DOCS];
  } catch {
    return [...DEFAULT_DOCS];
  }
}

function writeDocs(docs) {
  fs.writeFileSync(DB_FILE, JSON.stringify(docs, null, 2), "utf8");
}

function deleteUploadFileByUrl(imageUrl) {
  if (!imageUrl || !imageUrl.startsWith("/uploads/")) return;
  const filename = path.basename(imageUrl);
  const fullPath = path.join(UPLOADS_DIR, filename);
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
}

function signAdminToken() {
  const payload = Buffer.from(
    JSON.stringify({ role: "admin", exp: Date.now() + 24 * 60 * 60 * 1000 })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", TOKEN_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifyAdminToken(token) {
  if (!token || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", TOKEN_SECRET)
    .update(payload)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return (
      decoded.role === "admin" &&
      typeof decoded.exp === "number" &&
      decoded.exp > Date.now()
    );
  } catch {
    return false;
  }
}

function requireAdmin(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!verifyAdminToken(token)) {
    return res.status(401).json({ message: "Akses ditolak. Silakan login admin terlebih dahulu." });
  }
  return next();
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const extMap = {
      "image/jpeg": ".jpg",
      "image/png": ".png",
      "image/webp": ".webp",
      "image/gif": ".gif"
    };
    const ext =
      extMap[file.mimetype] ||
      path.extname(file.originalname).toLowerCase() ||
      ".jpg";
    const uniqueName = `buroq-${Date.now()}-${crypto.randomBytes(4).toString("hex")}${ext}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Hanya file gambar (JPG, PNG, WebP, GIF) yang diperbolehkan."));
    }
  }
});

app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(UPLOADS_DIR));
app.use(express.static(PUBLIC_DIR));

// Halaman khusus Admin (/admin)
app.get("/admin", (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, "admin.html"));
});

// Auth Admin
app.post("/api/admin/login", (req, res) => {
  const pin = String(req.body?.pin || "").trim();
  if (!pin || pin !== ADMIN_PIN) {
    return res.status(401).json({ message: "PIN Admin salah." });
  }
  const token = signAdminToken();
  return res.json({ token, expiresInHours: 24 });
});

app.get("/api/admin/verify", requireAdmin, (_req, res) => {
  return res.json({ authenticated: true });
});

// Publik: Ambil daftar dokumentasi
app.get("/api/docs", (req, res) => {
  const category = String(req.query.category || "Semua").trim();
  const docs = readDocs();
  if (!category || category === "Semua") {
    return res.json(docs);
  }
  return res.json(docs.filter((item) => item.category === category));
});

// Admin: Tambah dokumentasi baru + upload foto (tanpa PJ)
app.post("/api/docs", requireAdmin, (req, res) => {
  upload.single("photo")(req, res, (err) => {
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
      if (req.file) deleteUploadFileByUrl(`/uploads/${req.file.filename}`);
      return res.status(400).json({ message: "Harap lengkapi seluruh kolom wajib (*)." });
    }

    if (!ALLOWED_CATEGORIES.has(category)) {
      if (req.file) deleteUploadFileByUrl(`/uploads/${req.file.filename}`);
      return res.status(400).json({ message: "Kategori pilar program tidak valid." });
    }

    const newDoc = {
      id: `doc-${Date.now()}`,
      title,
      category,
      date,
      location,
      image: req.file ? `/uploads/${req.file.filename}` : "",
      summary
    };

    const docs = readDocs();
    const updated = [newDoc, ...docs];
    writeDocs(updated);

    return res.status(201).json({ data: newDoc, docs: updated });
  });
});

// Admin: Edit dokumentasi & ganti/hapus foto yang sudah terlanjur di-upload
app.put("/api/docs/:id", requireAdmin, (req, res) => {
  upload.single("photo")(req, res, (err) => {
    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ message: "Ukuran foto maksimal 5 MB." });
    }
    if (err) {
      return res.status(400).json({ message: err.message || "Gagal mengunggah foto." });
    }

    const docId = String(req.params.id || "").trim();
    const docs = readDocs();
    const index = docs.findIndex((d) => d.id === docId);

    if (index === -1) {
      if (req.file) deleteUploadFileByUrl(`/uploads/${req.file.filename}`);
      return res.status(404).json({ message: "Catatan dokumentasi tidak ditemukan." });
    }

    const title = String(req.body?.title || "").trim();
    const category = String(req.body?.category || "").trim();
    const date = String(req.body?.date || "").trim();
    const location = String(req.body?.location || "").trim();
    const summary = String(req.body?.summary || "").trim();
    const removeExistingPhoto = String(req.body?.removePhoto || "") === "true";

    if (!title || !category || !date || !location || !summary) {
      if (req.file) deleteUploadFileByUrl(`/uploads/${req.file.filename}`);
      return res.status(400).json({ message: "Harap lengkapi seluruh kolom wajib (*)." });
    }

    if (!ALLOWED_CATEGORIES.has(category)) {
      if (req.file) deleteUploadFileByUrl(`/uploads/${req.file.filename}`);
      return res.status(400).json({ message: "Kategori pilar program tidak valid." });
    }

    const existing = docs[index];
    let updatedImage = existing.image || "";

    if (req.file) {
      // Hapus foto lama jika diganti foto baru
      deleteUploadFileByUrl(existing.image);
      updatedImage = `/uploads/${req.file.filename}`;
    } else if (removeExistingPhoto) {
      // Hapus foto lama jika admin menekan tombol hapus foto saat edit
      deleteUploadFileByUrl(existing.image);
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

    docs[index] = updatedDoc;
    writeDocs(docs);

    return res.json({ message: "Perubahan berhasil disimpan.", data: updatedDoc, docs });
  });
});

// Admin: Hapus dokumentasi & file fotonya
app.delete("/api/docs/:id", requireAdmin, (req, res) => {
  const docId = String(req.params.id || "").trim();
  const docs = readDocs();
  const target = docs.find((d) => d.id === docId);

  if (!target) {
    return res.status(404).json({ message: "Catatan dokumentasi tidak ditemukan." });
  }

  deleteUploadFileByUrl(target.image);
  const updated = docs.filter((d) => d.id !== docId);
  writeDocs(updated);

  return res.json({ message: "Catatan berhasil dihapus.", docs: updated });
});

// Admin: Reset ke data bawaan (kosong)
app.post("/api/docs/reset", requireAdmin, (_req, res) => {
  const currentDocs = readDocs();
  currentDocs.forEach((item) => deleteUploadFileByUrl(item.image));
  const freshDocs = [...DEFAULT_DOCS];
  writeDocs(freshDocs);
  return res.json({ message: "Data dikosongkan ke bawaan.", docs: freshDocs });
});

// Fallback ke index.html (aman untuk Express 4 & 5)
app.use((_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, "index.html"));
});

app.listen(PORT, () => {
  console.log(`Server BUROQ berjalan di http://localhost:${PORT}`);
});