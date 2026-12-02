
/* ==========================================================================
   BUROQ — Frontend terhubung ke Backend REST API & Upload Foto Admin
   ========================================================================== */

const API_BASE = "";
const ADMIN_TOKEN_KEY = "buroq_admin_jwt";

let activeCategory = "Semua";
let docsData = [];
let selectedPhotoFile = null;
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

// Elemen Autentikasi Admin
const openAdminLoginBtn = document.getElementById("openAdminLoginBtn");
const footerAdminBtn = document.getElementById("footerAdminBtn");
const adminLogoutBtn = document.getElementById("adminLogoutBtn");
const adminLoginModal = document.getElementById("adminLoginModal");
const adminLoginClose = document.getElementById("adminLoginClose");
const adminLoginForm = document.getElementById("adminLoginForm");
const adminPinInput = document.getElementById("adminPinInput");
const adminLoginError = document.getElementById("adminLoginError");

// Elemen Input & Pratinjau Foto
const docPhotoInput = document.getElementById("docPhoto");
const photoPreviewWrap = document.getElementById("photoPreviewWrap");
const photoPreviewImg = document.getElementById("photoPreviewImg");
const removePhotoBtn = document.getElementById("removePhotoBtn");

// Elemen Modal Detail
const detailModal = document.getElementById("detailModal");
const modalClose = document.getElementById("modalClose");
const modalImage = document.getElementById("modalImage");
const modalCategory = document.getElementById("modalCategory");
const modalTitle = document.getElementById("modalTitle");
const modalDate = document.getElementById("modalDate");
const modalLocation = document.getElementById("modalLocation");
const modalPic = document.getElementById("modalPic");
const modalSummary = document.getElementById("modalSummary");

function getAdminToken() {
  try {
    return sessionStorage.getItem(ADMIN_TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

function setAdminToken(token) {
  try {
    if (token) {
      sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    }
  } catch {
    // Abaikan jika sessionStorage dibatasi
  }
}

function applyAdminUI(authenticated) {
  isAdmin = Boolean(authenticated);

  document.querySelectorAll(".admin-only").forEach((el) => {
    el.hidden = !isAdmin;
  });

  if (openAdminLoginBtn) {
    openAdminLoginBtn.hidden = isAdmin;
  }
  if (footerAdminBtn) {
    footerAdminBtn.textContent = isAdmin ? "Mode Admin Aktif" : "Akses Admin";
  }

  renderDocs();
}

async function verifyExistingSession() {
  const token = getAdminToken();
  if (!token) {
    applyAdminUI(false);
    return;
  }
  try {
    const res = await fetch(`${API_BASE}/api/admin/verify`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    applyAdminUI(res.ok);
    if (!res.ok) setAdminToken("");
  } catch {
    applyAdminUI(false);
  }
}

function openAdminModal() {
  if (isAdmin) {
    const panel = document.getElementById("catatan");
    if (panel) panel.scrollIntoView({ behavior: "smooth" });
    return;
  }
  adminLoginError.textContent = "";
  adminPinInput.value = "";
  adminLoginModal.classList.add("open");
  adminLoginModal.setAttribute("aria-hidden", "false");
  setTimeout(() => adminPinInput.focus(), 50);
}

function closeAdminModal() {
  adminLoginModal.classList.remove("open");
  adminLoginModal.setAttribute("aria-hidden", "true");
}

function clearPhotoSelection() {
  selectedPhotoFile = null;
  if (docPhotoInput) docPhotoInput.value = "";
  if (photoPreviewImg) photoPreviewImg.src = "";
  if (photoPreviewWrap) photoPreviewWrap.hidden = true;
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

async function fetchDocs() {
  try {
    const res = await fetch(`${API_BASE}/api/docs`);
    if (!res.ok) throw new Error("Gagal memuat data dari server");
    const list = await res.json();
    docsData = Array.isArray(list) ? list : [];
    renderDocs();
  } catch {
    docsGrid.innerHTML =
      '<p style="color:#b91c1c;grid-column:1/-1;">Gagal terhubung ke server backend. Pastikan server sudah berjalan.</p>';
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
    .map((item) => {
      const thumbMarkup = item.image
        ? `<div class="doc-thumb"><img src="${escapeHTML(item.image)}" alt="Foto ${escapeHTML(item.title)}" loading="lazy" /></div>`
        : `<div class="doc-thumb doc-thumb-placeholder"><span>Dokumentasi BUROQ</span></div>`;

      const deleteButtonMarkup = isAdmin
        ? `<button type="button" class="doc-delete-btn" data-delete-id="${escapeHTML(item.id)}" title="Hapus catatan ini">Hapus</button>`
        : "";

      return `
        <article class="doc-card">
          <div>
            ${thumbMarkup}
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
            <div class="doc-card-actions">
              <button type="button" class="doc-open-btn" data-id="${escapeHTML(item.id)}">
                Lihat Detail &rarr;
              </button>
              ${deleteButtonMarkup}
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function openModal(docId) {
  const item = docsData.find((d) => d.id === docId);
  if (!item) return;

  if (item.image) {
    modalImage.src = item.image;
    modalImage.hidden = false;
  } else {
    modalImage.src = "";
    modalImage.hidden = true;
  }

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

// Event Listeners Autentikasi Admin
if (openAdminLoginBtn) openAdminLoginBtn.addEventListener("click", openAdminModal);
if (footerAdminBtn) footerAdminBtn.addEventListener("click", openAdminModal);
if (adminLoginClose) adminLoginClose.addEventListener("click", closeAdminModal);

if (adminLoginModal) {
  adminLoginModal.addEventListener("click", (e) => {
    if (e.target === adminLoginModal) closeAdminModal();
  });
}

if (adminLoginForm) {
  adminLoginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const pin = adminPinInput.value.trim();
    if (!pin) return;

    try {
      const res = await fetch(`${API_BASE}/api/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin })
      });
      const data = await res.json();

      if (!res.ok) {
        adminLoginError.style.color = "#b91c1c";
        adminLoginError.textContent = data.message || "PIN Admin salah.";
        adminPinInput.focus();
        return;
      }

      setAdminToken(data.token);
      applyAdminUI(true);
      closeAdminModal();
      const catatanSection = document.getElementById("catatan");
      if (catatanSection) catatanSection.scrollIntoView({ behavior: "smooth" });
    } catch {
      adminLoginError.style.color = "#b91c1c";
      adminLoginError.textContent = "Gagal menghubungi server login.";
    }
  });
}

if (adminLogoutBtn) {
  adminLogoutBtn.addEventListener("click", () => {
    clearPhotoSelection();
    setAdminToken("");
    applyAdminUI(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

// Event Listeners Pilih Foto (Admin Only)
if (docPhotoInput) {
  docPhotoInput.addEventListener("change", (e) => {
    if (!isAdmin) return;
    const file = e.target.files && e.target.files[0];
    if (!file) {
      clearPhotoSelection();
      return;
    }

    if (!file.type.startsWith("image/")) {
      formFeedback.style.color = "#b91c1c";
      formFeedback.textContent = "File harus berupa gambar (JPG, PNG, WebP, GIF).";
      clearPhotoSelection();
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      formFeedback.style.color = "#b91c1c";
      formFeedback.textContent = "Ukuran foto maksimal 5 MB.";
      clearPhotoSelection();
      return;
    }

    selectedPhotoFile = file;
    photoPreviewImg.src = URL.createObjectURL(file);
    photoPreviewWrap.hidden = false;
    formFeedback.textContent = "";
  });
}

if (removePhotoBtn) {
  removePhotoBtn.addEventListener("click", clearPhotoSelection);
}

filterBar.addEventListener("click", (e) => {
  const btn = e.target.closest(".filter-btn");
  if (!btn) return;

  activeCategory = btn.dataset.category || "Semua";
  filterBar.querySelectorAll(".filter-btn").forEach((b) => {
    b.classList.toggle("active", b === btn);
  });
  renderDocs();
});

docsGrid.addEventListener("click", async (e) => {
  const openBtn = e.target.closest(".doc-open-btn");
  if (openBtn) {
    openModal(openBtn.dataset.id);
    return;
  }

  const deleteBtn = e.target.closest(".doc-delete-btn");
  if (deleteBtn && isAdmin) {
    const id = deleteBtn.dataset.deleteId;
    try {
      const res = await fetch(`${API_BASE}/api/docs/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${getAdminToken()}` }
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          setAdminToken("");
          applyAdminUI(false);
        }
        return;
      }
      docsData = Array.isArray(data.docs) ? data.docs : docsData.filter((d) => d.id !== id);
      renderDocs();
    } catch {
      // Abaikan error jaringan sesaat
    }
  }
});

modalClose.addEventListener("click", closeModal);
detailModal.addEventListener("click", (e) => {
  if (e.target === detailModal) closeModal();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (detailModal.classList.contains("open")) closeModal();
    if (adminLoginModal.classList.contains("open")) closeAdminModal();
  }
});

if (docForm) {
  docForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!isAdmin) {
      openAdminModal();
      return;
    }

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

    const formData = new FormData();
    formData.append("title", title);
    formData.append("category", category);
    formData.append("date", date);
    formData.append("location", location);
    formData.append("pic", pic);
    formData.append("summary", summary);
    if (selectedPhotoFile) {
      formData.append("photo", selectedPhotoFile);
    }

    try {
      formFeedback.style.color = "#475569";
      formFeedback.textContent = "Mengunggah foto & menyimpan ke server...";

      const res = await fetch(`${API_BASE}/api/docs`, {
        method: "POST",
        headers: { Authorization: `Bearer ${getAdminToken()}` },
        body: formData
      });
      const result = await res.json();

      if (!res.ok) {
        if (res.status === 401) {
          setAdminToken("");
          applyAdminUI(false);
        }
        formFeedback.style.color = "#b91c1c";
        formFeedback.textContent = result.message || "Gagal menyimpan dokumentasi.";
        return;
      }

      docsData = Array.isArray(result.docs) ? result.docs : [result.data, ...docsData];
      renderDocs();
      docForm.reset();
      clearPhotoSelection();

      const todayInput = document.getElementById("docDate");
      if (todayInput) todayInput.value = new Date().toISOString().split("T")[0];

      formFeedback.style.color = "#15803d";
      formFeedback.textContent = "Foto & dokumentasi berhasil tersimpan di server.";
    } catch {
      formFeedback.style.color = "#b91c1c";
      formFeedback.textContent = "Terjadi kesalahan koneksi ke backend.";
    }
  });
}

if (resetDocsBtn) {
  resetDocsBtn.addEventListener("click", async () => {
    if (!isAdmin) return;
    try {
      const res = await fetch(`${API_BASE}/api/docs/reset`, {
        method: "POST",
        headers: { Authorization: `Bearer ${getAdminToken()}` }
      });
      const result = await res.json();
      if (!res.ok) return;

      docsData = Array.isArray(result.docs) ? result.docs : [];
      clearPhotoSelection();
      activeCategory = "Semua";
      filterBar.querySelectorAll(".filter-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.category === "Semua");
      });
      renderDocs();
      formFeedback.style.color = "#15803d";
      formFeedback.textContent = "Data dikembalikan ke bawaan di server.";
    } catch {
      // Abaikan error jaringan sesaat
    }
  });
}

navToggle.addEventListener("click", () => {
  const isOpen = navMenu.classList.toggle("open");
  navToggle.setAttribute("aria-expanded", String(isOpen));
});

navMenu.querySelectorAll("a, button").forEach((item) => {
  item.addEventListener("click", () => {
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

verifyExistingSession();
fetchDocs();