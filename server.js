require("dotenv").config();
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const ADMIN_PIN = process.env.ADMIN_PIN || "katasandi123";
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

const DEFAULT_DOCS = [
  {
    id: "doc-1",
    title: "Pendampingan Muroja'ah & Hafalan Juz Amma",
    category: "Pendidikan & Literasi",
    date: "2026-11-18",
    location: "Asrama Putra Blok B",
    pic: "Divisi Pendidikan Santri",
    image: "",
    summary:
      "Kegiatan pendampingan setoran hafalan dan pembenahan makhrajul huruf ba'da Maghrib hingga Isya. Santri pengabdi membimbing kelompok kecil secara bergilir serta mencatat progres harian tiap santri."
  },
  {
    id: "doc-2",
    title: "Apel Adab & Pembiasaan Shalat Berjamaah",
    category: "Pendidikan & Literasi",
    date: "2026-11-20",
    location: "Masjid Utama Pondok",
    pic: "Sie Pembinaan & Ketertiban",
    image: "",
    summary:
      "Pengkondisian shaf jamaah, pembacaan wirid bersama, serta penyampaian nasihat singkat mengenai adab menuntut ilmu dan menjaga ketenangan lingkungan masjid."
  },
  {
    id: "doc-3",
    title: "Kerja Bakti Sanitasi & Penataan Taman Pondok",
    category: "Lingkungan & Sarana",
    date: "2026-11-22",
    location: "Halaman & Saluran Air Pondok",
    pic: "Divisi Kebersihan & Sarana",
    image: "",
    summary:
      "Pembersihan saluran air menjelang musim hujan, pemangkasan tanaman liar, serta penataan area jemuran dan tempat wudhu agar tetap bersih dan sehat."
  },
  {
    id: "doc-4",
    title: "Bakti Sosial & Pembagian Paket Sembako Warga",
    category: "Sosial & Syiar Umat",
    date: "2026-11-24",
    location: "Lingkungan Sekitar Pondok",
    pic: "Tim Khidmah Masyarakat",
    image: "",
    summary:
      "Penyaluran paket kebutuhan pokok kepada keluarga dhuafa dan lansia di sekitar pondok sebagai wujud silaturahmi serta kepedulian sosial santri BUROQ."
  },
  {
    id: "doc-5",
    title: "Kelas Bahasa Arab & Percakapan Harian",
    category: "Pendidikan & Literasi",
    date: "2026-11-26",
    location: "Ruang Kelas 04",
    pic: "Divisi Bahasa & Literasi",
    image: "",
    summary:
      "Latihan muhadatsah tematik seputar aktivitas pondok, penambahan mufrodat baru, dan simulasi dialog singkat untuk meningkatkan kepercayaan diri berbahasa."
  },
  {
    id: "doc-6",
    title: "Piket Kebersihan Asrama & Audit Fasilitas",
    category: "Lingkungan & Sarana",
    date: "2026-11-29",
    location: "Komplek Asrama Santri",
    pic: "Koordinator Pengabdian",
    image: "",
    summary:
      "Pemeriksaan rutin kebersihan kamar, penerangan, serta pendataan perlengkapan yang membutuhkan perbaikan ringan agar kenyamanan belajar santri terjaga."
  }
];

// Pastikan direktori & file data tersedia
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

// Token admin berbasis HMAC (berlaku 24 jam)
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
    return decoded.role === "admin" && typeof decoded.exp === "number" && decoded.exp > Date.now();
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

// Konfigurasi Multer untuk upload foto aman
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const extMap = {
      "image/jpeg": ".jpg",
      "image/png": ".png",
      "image/webp": ".webp",
      "image/gif": ".gif"
    };
    const ext = extMap[file.mimetype] || path.extname(file.originalname).toLowerCase() || ".jpg";
    const uniqueName = `buroq-${Date.now()}-${crypto.randomBytes(4).toString("hex")}${ext}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // Maksimal 5 MB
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

// Admin: Tambah dokumentasi baru + upload foto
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
    const pic = String(req.body?.pic || "").trim();
    const summary = String(req.body?.summary || "").trim();

    if (!title || !category || !date || !location || !pic || !summary) {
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
      pic,
      image: req.file ? `/uploads/${req.file.filename}` : "",
      summary
    };

    const docs = readDocs();
    const updated = [newDoc, ...docs];
    writeDocs(updated);

    return res.status(201).json({ data: newDoc, docs: updated });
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

// Admin: Reset ke data bawaan
app.post("/api/docs/reset", requireAdmin, (_req, res) => {
  const currentDocs = readDocs();
  currentDocs.forEach((item) => deleteUploadFileByUrl(item.image));
  const freshDocs = [...DEFAULT_DOCS];
  writeDocs(freshDocs);
  return res.json({ message: "Data dikembalikan ke bawaan.", docs: freshDocs });
});

// Fallback ke index.html untuk frontend
app.get((_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, "index.html"));
});

app.listen(PORT, () => {
  console.log(`Server BUROQ berjalan di http://localhost:${PORT}`);
});