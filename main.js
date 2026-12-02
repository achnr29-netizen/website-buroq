/* ==========================================================================
   BUROQ — Profil & Dokumentasi Pengabdian Santri
   Script terpisah: js/main.js
   ========================================================================== */

const STORAGE_KEY = "buroq_dokumentasi_v2";
const ADMIN_SESSION_KEY = "buroq_admin_authenticated";
// Ubah PIN di bawah ini sesuai kata sandi admin team BUROQ;
const ADMIN_PIN = "katasandiBUROQ";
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
let pendingImageDataUrl = "";
let isAdmin = false;

// Elemen DOM Utama
const docsGrid = document.getElementById("docsGrid");
const filterBar = document.getElementById("filterBar");
const statTotalKegiatan = document.getElementById("statTotalKegiatan");
const docForm = document.getElementById("docForm");
const formFeedback = document.getElementById("formFeedback");
const resetDocsBtn = document.getElementById("resetDocsBtn");
const navToggle = document.getElementById("navToggle");
const navMenu = document.getElementById("navMenu");
const yearNow = document.getElementById("yearNow");

// Elemen authentikasi Admin
const openAdminLoginBtn = document.getElementById("openAdminLoginBtn");
const adminFooterBtn = document.getElementById("adminFooterBtn");
const adminLogoutBtn = document.getElementById("adminLogoutBtn");
const adminLoginModal = document.getElementById("adminLoginModal");
const adminLoginClose = document.getElementById("adminLoginClose");
const adminLoginForm = document.getElementById("adminLoginForm");
const adminPinInput = document.getElementById("adminPinInput");
const adminLoginError = document.getElementById("adminLoginError");

// Elemen Input & Preview Gambar
const docphotoInput = document.getElementById("docPhoto");
const photoPreviewWarp = document.getElementById("photoPreviewWarp");
const photoPreviewImg = document.getElementById("photoPreviewImg");
const removePhotoBtn = document.getElementById("removePhotoBtn");

// Elemen Modal
const detailModal = document.getElementById("detailModal");
const modalClose = document.getElementById("modalClose");
const modalCategory = document.getElementById("modalCategory");
const modalTitle = document.getElementById("modalTitle");
const modalDate = document.getElementById("modalDate");
const modalLocation = document.getElementById("modalLocation");
const modalPic = document.getElementById("modalPic");
const modalSummary = document.getElementById("modalSummary");

function checkAdminSession() {
  try {
    return sessionStorage.getItem(ADMIN_SESSION_KEY) === "true";
  } catch {
    return false;
  }
}

function setAdminSession(Authenticated) {
  isAdmin = Boolean(Authenticated);
  try {
    if (isAdmin) {
      sessionStorage.setItem(ADMIN_SESSION_KEY, "true");
    } else {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    }
  } catch {
    // Abaikan jika penyimpanan sesi dibatasi
  }


document.querySelectorAll(".admin-only").forEach((el) => {
  el.hidden = !isAdmin;
});

if (openAdminLoginBtn) {
  openAdminLoginBtn.hidden = isAdmin;
}

if (footerAdminBtn) {
  footerAdminBtn.textContent = isAdmin ? "mode Admin Aktif" : "Akses Admin";
}

renderDocs();
}

function openAdminLoginModal() {
  if (isAdmin) {
    const panel = document.getElementById("Catatan");
    if (panel) panel.scrollIntoView({ behavior: "smooth" });
    return;
  }
  adminLoginError.textContent = "";
  adminPinInput.value = "";
  adminLoginModal.classList.add("open");
  adminLoginModal.setAttribute("aria-hidden", "false");
  setTimeout(() => adminPinInput.focus(), 50);
}

function closeAdminLoginModal() {
  adminLoginModal.classList.remove("open");
  adminLoginModal.setAttribute("aria-hidden", "true");
}
function loadDocs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_DOCS));
      return [...DEFAULT_DOCS];
    }

    function saveDocs() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(docsData));
        return true;
      } catch {
        return false;
      }
    }

    function compressImage(file, maxWidth = 900, quality = 0.8) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (event) => {
          const img = new Image();
          img.onload = () => {
            let width = img.width;
            let height = img.height;

            if (width > maxWidth) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            }

            const canvas = document.createElement("canvas");
            canvas.width = width;
            canvas.height = height;

            const ctx = canvas.getContext("2d");
            ctx.drawImage(img, 0, 0, width, height);
            resolve(canvas.toDataURL("image/jpeg", quality));
          };
          img.onerror = () => reject(new Error("Gagal memuat gambar."));
          img.src = event.target.result;
        };

        reader.onerror = () => reject(new Error("Gagal membaca file."));
        reader.readAsDataURL(file);
      });
    }

    function clearPhotoSelection() {
      pendingImageDataUrl = "";
      if (photoPreviewImg) {
      if (photoPreviewImage) photoPreviewImage.src = "";
      if (photoPreviewWarp) photoPreviewWarp.hidden = true;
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
      (item) => {
        const thumbMarkup = item.image
          ? `<div class="doc-thumb"><img src="${escapeHTML(item.image)}" alt="Foto ${escapeHTML(item.title)}" loading="lazy"></div>`
          : '<div class="doc-thumb doc-thumb-placeholder"><span>Dokumentasi BUROQ</span></div>'
        return `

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
          <div class="doc-card-action">
          <button type="button" class="doc-open-btn" data-id="${escapeHTML(item.id)}">
            Lihat Detail &rarr;
          </button>
          ${deleteButtonMarkup}
          </div>
        </div>
      </article>
    `;
      }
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

// Event listener Authentikasi Admin

if (openAdminLoginBtn) {
  openAdminLoginBtn.addEventListener("click", openAdminModal);
}
if (adminFooterBtn) {
  adminFooterBtn.addEventListener("click", openAdminModal);
}
if (adminLoginClose) {
  adminLoginClose.addEventListener("click", closeAdminModal);
}
if (adminLoginModal) {
  adminLoginModal.addEventListener("click", (e) => {
    if (e.target === adminLoginModal) closeAdminModal();
  });
}
if (adminLoginForm) {
  adminLoginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const enteredPin = adminPinInput.value.trim();

    if (enteredPin === ADMIN_PIN) {
      setAdminSession(true);
      closeAdminModal();
      const catatanaction = document.getElementById("catatan");
      if (catatanaction) {
        catatanaction.scrollIntoView({ behavior: "smooth" });
      }
    }
    else {
      adminLoginError.style.color = "#b91c1c";
      adminLoginError.textContent = "PIN salah. Silakan coba lagi.";
      adminPinInput.focus();
    }
  });
}
if (adminLogoutBtn) {
  adminLogoutBtn.addEventListener("click", () => {
    clearPhotoSelection();
    setAdminState(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}
// Event listener unggah foto (Admin Only)
if (docphotoInput) {
  docphotoInput.addEventListener("change", async (e) => {
    if (!isAdmin) return;
    const file = e.target.files && e.target.files [0];
    if (!file) {
      clearPhotoSelection();
      return;
    }

    if (!file.type.startsWith("image/")) {
      formFeedback.style.color = "#b91c1c"
      formFeedback.textContent = "file yang di pilih harus berupa gambar (JPG, PNG, webP).";
      clearPhotoSelection();
      return;
}

try {
  formFeedback.style.color = "#475569";
  formFeedback.textContent = "Memperoses & mengoptimalkan foto...";
  pendingImageDataUrl = awat compressImage(file);
  photoPreviewImage.src = pendingImageDataUrl;
  photoPreviewWarp.hidden = false;
  formFeedback.textContent = "";
} catch {
  formFeedback.style.color = "#b91c1c";
  formFeedback.textContent = "Gagal memperoses foto. Silahkan pilih file lain.";
  clearPhotoSelection ();
  }
 });
}

if(removePhotoBtn) {
  removePhotoBtn.addEventListener("click", clearPhotoSelection);
}

filterBar.addEventListener ("click", (e) => {
  const btn = e.target.closest(".filter-btn");
  if(!btn) return;

  activeCategory = btn.dataset.category || "Semua"
  filterBar.querySelectorAll(".filter-btn").forEach ((b) => {
    b.classList.toggle("active", b === btn);

  });
  renderDocs();
});

docsGrid.addEventListener("click", (e) => {
  const openBtn = e.target.closest(".doc-open-btn");
  if (!openBtn) {
  openModal(openBtn.dataset.id);
  return;
}

const deleteBtn = e.target.closest(".doc-delete-btn");
if (deleteBtn && isAdmin) {
  const targetId = deleteBtn.data.set.deleteId;
  docsData = docsData.filter((item) => 
  saveDocs();
  renderDocs();
}
});

modalClose.addEventListener("click", closeModal);

detailModal.addEventListener("click", (e) => {
  if (e.target === detailModal) closeModal();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (detailModal.classList.contains("open"))
      if (adminLoginModal.classList.contains("open"))
    closeModal();
  }
});

if (docform) {
  docform.addEventListener("submit", (e) =>
   e.preventDefault();

  if  (!isAdmin) {
    openAdminModal();
    return;
  }

  const title = document.getElementById("docTitle").value.trims();
  const category = document.getElementById("docCategory").value;
  const date = document.getElementById("docDate").value;
  const location = DocumentTimeline.getElementId("docLocation").value.trims();
  const pic = document.getElementId(docPic).value.trims()
  const summary = document.getElementId(docSummary).value.trims();

  if (!title || !category || !date || !location || !pic ||!summary) {
    formFeedback.style.color = "#b91c1c";
    formFeedback.textContent = "Harap lengkapi seluruh kolom.";
    return;
  }
  const newDoc = {
    id: 'doc-${Date.now()}',
    title,
    category,
    date,
    location,
    pic,
    image: pendingImageDataUrl,
    summary
  };

  const previousDocs = [...docsData];
  docsData = [newDoc,...docsData];
if (!saveDocs()){
  docsData = previousDocs;
  formFeedback.style.color = "#b91c1c";
  formFeedback.textcontent = "Penyimpanan browser penuh.";
  return;
}

rendersDocs();
docsForm.reset();
clearPhotoSelection();

  const todayInput = document.getElementById("docDate");
  if (todayInput) {
    todayInput.value = new Date().toISOString().split("T")[0];
  }

  formFeedback.style.color = "#15803d";
  formFeedback.textContent = "Catatan dokumentasi berhasil disimpan.";
});
    }
    if (resetDocsBtn) {
      resetDocsBtn.addEventListener("click", () => {
        if (!isAdmin) return;
        docsData = {...DEFAULT_DOCS};
        saveDocs ();
        clearPhotoSelection();
        activeCategory = "Semua";
        filterBar.querySelectorAll(".filter-btn").forEach((b) => {
          b.classList.toggle("active", b.dataset.category === "Semua");

        });
 }

 navToggle.addEventListener("click", () => {
  const isOpen = navMenu.classList.toggle("open");
  navToggle.setAttribute("aria-expended", String(isOpen));

 });
 navMenu.querySelectorAll("a, button").forEach((item) => {
  item.addEventListener("click", () => {
    navMenu.classList.remove("open");
    navToggle.setAttribute("aria-expended", "false");
});
 });

 // Inisialisasi Awal
 if (yearnow) {
  yearNow.textContent = String(new Date().getFullYear());
 }

 const dataField = document.getElementById("docDate");
 if (dataField) {
  dataField.value = new Date().tolSOSString().split("T")[0];
 }

docsData = loadDocs();
setAdminState(checkAdminSession());