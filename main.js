/* ==========================================================================
   BUROQ — Profil & Dokumentasi Pengabdian Santri
   Script terpisah: js/main.js
   ========================================================================== */

const STORAGE_KEY = "buroq_dokumentasi_v1";

const DEFAULT_DOCS = [
  {
    id: "doc-1",
    title: "Pendampingan Muroja'ah & Hafalan Juz Amma",
    category: "Pendidikan & Literasi",
    date: "2026-11-18",
    location: "Asrama Putra Blok B",
    pic: "Divisi Pendidikan Santri",
    summary:
      "Kegiatan pendampingan setoran hafalan dan pembenahan makhrajul huruf ba'da Maghrib hingga Isya. Santri pengabdi membimbing kelompok kecil secara bergilir serta mencatat progres harian tiap santri."
  },
  {
    id: "doc-2",
    title: "Apel Adab & Pembiasaan Shalat Berjamaah",
    category: "Pembinaan Adab & Ibadah",
    date: "2026-11-20",
    location: "Masjid Utama Pondok",
    pic: "Sie Pembinaan & Ketertiban",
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
    summary:
      "Pemeriksaan rutin kebersihan kamar, penerangan, serta pendataan perlengkapan yang membutuhkan perbaikan ringan agar kenyamanan belajar santri terjaga."
  }
];

let activeCategory = "Semua";
let docsData = [];

// Elemen DOM
const docsGrid = document.getElementById("docsGrid");
const filterBar = document.getElementById("filterBar");
const statTotalKegiatan = document.getElementById("statTotalKegiatan");
const docForm = document.getElementById("docForm");
const formFeedback = document.getElementById("formFeedback");
const resetDocsBtn = document.getElementById("resetDocsBtn");
const navToggle = document.getElementById("navToggle");
const navMenu = document.getElementById("navMenu");
const yearNow = document.getElementById("yearNow");

// Elemen Modal
const detailModal = document.getElementById("detailModal");
const modalClose = document.getElementById("modalClose");
const modalCategory = document.getElementById("modalCategory");
const modalTitle = document.getElementById("modalTitle");
const modalDate = document.getElementById("modalDate");
const modalLocation = document.getElementById("modalLocation");
const modalPic = document.getElementById("modalPic");
const modalSummary = document.getElementById("modalSummary");

function loadDocs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_DOCS));
      return [...DEFAULT_DOCS];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [...DEFAULT_DOCS];
  } catch {
    return [...DEFAULT_DOCS];
  }
}

function saveDocs() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(docsData));
  } catch {
    // Abaikan jika penyimpanan lokal dibatasi
  }
}

function formatTanggalID(dateStr) {
  if (!dateStr) return "-";
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const dateObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(dateObj.getTime())) return dateStr;
  return dateObj.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

function escapeHTML(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function updateStats() {
  if (statTotalKegiatan) {
    statTotalKegiatan.textContent = String(docsData.length);
  }
}

function renderDocs() {
  updateStats();

  const filtered =
    activeCategory === "Semua"
      ? docsData
      : docsData.filter((item) => item.category === activeCategory);

  if (filtered.length === 0) {
    docsGrid.innerHTML =
      '<p style="color:#475569;grid-column:1/-1;">Belum ada catatan dokumentasi untuk pilar ini.</p>';
    return;
  }

  docsGrid.innerHTML = filtered
    .map(
      (item) => `
      <article class="doc-card">
        <div>
          <span class="doc-tag">${escapeHTML(item.category)}</span>
          <h3>${escapeHTML(item.title)}</h3>
          <p class="doc-summary">${escapeHTML(item.summary)}</p>
        </div>
        <div>
          <div class="doc-meta">
            <div><strong>Tanggal:</strong> ${escapeHTML(formatTanggalID(item.date))}</div>
            <div><strong>Lokasi:</strong> ${escapeHTML(item.location)}</div>
            <div><strong>PJ:</strong> ${escapeHTML(item.pic)}</div>
          </div>
          <button type="button" class="doc-open-btn" data-id="${escapeHTML(item.id)}">
            Lihat Detail &rarr;
          </button>
        </div>
      </article>
    `
    )
    .join("");
}

function openModal(docId) {
  const item = docsData.find((d) => d.id === docId);
  if (!item) return;

  modalCategory.textContent = item.category;
  modalTitle.textContent = item.title;
  modalDate.textContent = formatTanggalID(item.date);
  modalLocation.textContent = item.location;
  modalPic.textContent = item.pic;
  modalSummary.textContent = item.summary;

  detailModal.classList.add("open");
  detailModal.setAttribute("aria-hidden", "false");
  modalClose.focus();
}

function closeModal() {
  detailModal.classList.remove("open");
  detailModal.setAttribute("aria-hidden", "true");
}

// Event Listeners
filterBar.addEventListener("click", (e) => {
  const btn = e.target.closest(".filter-btn");
  if (!btn) return;

  activeCategory = btn.dataset.category || "Semua";
  filterBar.querySelectorAll(".filter-btn").forEach((b) => {
    b.classList.toggle("active", b === btn);
  });
  renderDocs();
});

docsGrid.addEventListener("click", (e) => {
  const btn = e.target.closest(".doc-open-btn");
  if (!btn) return;
  openModal(btn.dataset.id);
});

modalClose.addEventListener("click", closeModal);

detailModal.addEventListener("click", (e) => {
  if (e.target === detailModal) closeModal();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && detailModal.classList.contains("open")) {
    closeModal();
  }
});

docForm.addEventListener("submit", (e) => {
  e.preventDefault();

  const title = document.getElementById("docTitle").value.trim();
  const category = document.getElementById("docCategory").value;
  const date = document.getElementById("docDate").value;
  const location = document.getElementById("docLocation").value.trim();
  const pic = document.getElementById("docPic").value.trim();
  const summary = document.getElementById("docSummary").value.trim();

  if (!title || !category || !date || !location || !pic || !summary) {
    formFeedback.style.color = "#b91c1c";
    formFeedback.textContent = "Harap lengkapi seluruh kolom bertanda bintang (*).";
    return;
  }

  const newDoc = {
    id: `doc-${Date.now()}`,
    title,
    category,
    date,
    location,
    pic,
    summary
  };

  docsData = [newDoc, ...docsData];
  saveDocs();
  renderDocs();

  docForm.reset();
  const todayInput = document.getElementById("docDate");
  if (todayInput) {
    todayInput.value = new Date().toISOString().split("T")[0];
  }

  formFeedback.style.color = "#15803d";
  formFeedback.textContent = "Catatan dokumentasi berhasil disimpan.";
});

resetDocsBtn.addEventListener("click", () => {
  docsData = [...DEFAULT_DOCS];
  saveDocs();
  activeCategory = "Semua";
  filterBar.querySelectorAll(".filter-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.category === "Semua");
  });
  renderDocs();
  formFeedback.style.color = "#15803d";
  formFeedback.textContent = "Daftar dokumentasi dikembalikan ke data bawaan.";
});

navToggle.addEventListener("click", () => {
  const isOpen = navMenu.classList.toggle("open");
  navToggle.setAttribute("aria-expanded", String(isOpen));
});

navMenu.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    navMenu.classList.remove("open");
    navToggle.setAttribute("aria-expanded", "false");
  });
});

// Inisialisasi awal
if (yearNow) {
  yearNow.textContent = String(new Date().getFullYear());
}

const dateField = document.getElementById("docDate");
if (dateField) {
  dateField.value = new Date().toISOString().split("T")[0];
}

docsData = loadDocs();
renderDocs();
