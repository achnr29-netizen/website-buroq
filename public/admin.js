
const ADMIN_TOKEN_KEY = "buroq_admin_jwt";
let selectedPhotoFile = null;
let editingDocId = null;
let removeExistingPhoto = false;
let docsData = [];

const adminLoginCard = document.getElementById("adminLoginCard");
const adminDashboard = document.getElementById("adminDashboard");
const adminLoginForm = document.getElementById("adminLoginForm");
const adminPinInput = document.getElementById("adminPinInput");
const adminLoginError = document.getElementById("adminLoginError");
const adminLogoutBtn = document.getElementById("adminLogoutBtn");
const docForm = document.getElementById("docForm");
const formFeedback = document.getElementById("formFeedback");
const resetDocsBtn = document.getElementById("resetDocsBtn");
const adminDocsList = document.getElementById("adminDocsList");

const formModeBadge = document.getElementById("formModeBadge");
const formModeHeading = document.getElementById("formModeHeading");
const docPhotoLabel = document.getElementById("docPhotoLabel");
const submitDocBtn = document.getElementById("submitDocBtn");
const cancelEditBtn = document.getElementById("cancelEditBtn");

const docPhotoInput = document.getElementById("docPhoto");
const photoPreviewWrap = document.getElementById("photoPreviewWrap");
const photoPreviewImg = document.getElementById("photoPreviewImg");
const removePhotoBtn = document.getElementById("removePhotoBtn");

function getToken() {
  try {
    return sessionStorage.getItem(ADMIN_TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

function setToken(token) {
  try {
    if (token) sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
    else sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch {
    // Abaikan jika sessionStorage dibatasi
  }
}

function setAuthenticated(auth) {
  adminLoginCard.hidden = auth;
  adminDashboard.hidden = !auth;
  if (adminLogoutBtn) adminLogoutBtn.hidden = !auth;
}

function clearPhoto() {
  selectedPhotoFile = null;
  if (docPhotoInput) docPhotoInput.value = "";
  if (photoPreviewImg) photoPreviewImg.src = "";
  if (photoPreviewWrap) photoPreviewWrap.hidden = true;
}

function exitEditMode(resetFormFields = true) {
  editingDocId = null;
  removeExistingPhoto = false;
  if (resetFormFields) {
    docForm.reset();
    clearPhoto();
    const dateField = document.getElementById("docDate");
    if (dateField) dateField.value = new Date().toISOString().split("T")[0];
  }
  formModeBadge.textContent = "Panel Khusus Admin";
  formModeHeading.textContent = "Unggah Foto & Catat Kegiatan";
  docPhotoLabel.textContent = "Foto Dokumentasi (Maks. 5 MB)";
  submitDocBtn.textContent = "Publikasikan Dokumentasi";
  cancelEditBtn.hidden = true;
}

function enterEditMode(docId) {
  const item = docsData.find((d) => d.id === docId);
  if (!item) return;

  editingDocId = item.id;
  selectedPhotoFile = null;
  removeExistingPhoto = false;
  if (docPhotoInput) docPhotoInput.value = "";

  document.getElementById("docTitle").value = item.title || "";
  document.getElementById("docCategory").value = item.category || "Pendidikan & Literasi";
  document.getElementById("docDate").value = item.date || "";
  document.getElementById("docLocation").value = item.location || "";
  document.getElementById("docSummary").value = item.summary || "";

  if (item.image) {
    photoPreviewImg.src = item.image;
    photoPreviewWrap.hidden = false;
  } else {
    photoPreviewImg.src = "";
    photoPreviewWrap.hidden = true;
  }

  formModeBadge.textContent = "Mode Edit Dokumentasi";
  formModeHeading.textContent = "Edit Foto & Catatan Kegiatan";
  docPhotoLabel.textContent = "Ganti Foto Dokumentasi (Kosongkan jika tetap pakai foto lama)";
  submitDocBtn.textContent = "Simpan Perubahan";
  cancelEditBtn.hidden = false;
  formFeedback.textContent = "";

  docForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

function escapeHTML(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function loadDocs() {
  const res = await fetch("/api/docs");
  docsData = await res.json();
  renderAdminList();
}

function renderAdminList() {
  if (!adminDocsList) return;
  if (!docsData.length) {
    adminDocsList.innerHTML = "<p>Belum ada data dokumentasi.</p>";
    return;
  }
  adminDocsList.innerHTML = docsData
    .map(
      (item) => `
      <article class="doc-card">
        <div>
          ${
            item.image
              ? `<div class="doc-thumb"><img src="${escapeHTML(item.image)}" alt="Foto ${escapeHTML(item.title)}" loading="lazy" /></div>`
              : `<div class="doc-thumb doc-thumb-placeholder"><span>Dokumentasi BUROQ</span></div>`
          }
          <span class="doc-tag">${escapeHTML(item.category)}</span>
          <h4>${escapeHTML(item.title)}</h4>
          <p class="doc-summary">${escapeHTML(item.summary)}</p>
        </div>
        <div class="doc-card-actions">
          <span>${escapeHTML(item.date)} &bull; ${escapeHTML(item.location)}</span>
          <div class="doc-card-btns">
            <button type="button" class="doc-edit-btn" data-edit-id="${escapeHTML(item.id)}">Edit</button>
            <button type="button" class="doc-delete-btn" data-delete-id="${escapeHTML(item.id)}">Hapus</button>
          </div>
        </div>
      </article>
    `
    )
    .join("");
}

async function checkSession() {
  const token = getToken();
  if (!token) {
    setAuthenticated(false);
    return;
  }
  const res = await fetch("/api/admin/verify", {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (res.ok) {
    setAuthenticated(true);
    loadDocs();
  } else {
    setToken("");
    setAuthenticated(false);
  }
}

adminLoginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const pin = adminPinInput.value.trim();
  if (!pin) return;

  const res = await fetch("/api/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pin })
  });
  const data = await res.json();
  if (!res.ok) {
    adminLoginError.style.color = "#b91c1c";
    adminLoginError.textContent = data.message || "PIN Admin salah.";
    return;
  }

  setToken(data.token);
  adminLoginError.textContent = "";
  setAuthenticated(true);
  loadDocs();
});

if (adminLogoutBtn) {
  adminLogoutBtn.addEventListener("click", () => {
    exitEditMode(true);
    setToken("");
    setAuthenticated(false);
  });
}

if (docPhotoInput) {
  docPhotoInput.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
      formFeedback.style.color = "#b91c1c";
      formFeedback.textContent = "Pilih gambar valid (maks. 5 MB).";
      docPhotoInput.value = "";
      return;
    }
    selectedPhotoFile = file;
    removeExistingPhoto = false;
    photoPreviewImg.src = URL.createObjectURL(file);
    photoPreviewWrap.hidden = false;
  });
}

if (removePhotoBtn) {
  removePhotoBtn.addEventListener("click", () => {
    clearPhoto();
    if (editingDocId) {
      removeExistingPhoto = true;
    }
  });
}

if (cancelEditBtn) {
  cancelEditBtn.addEventListener("click", () => {
    exitEditMode(true);
    formFeedback.textContent = "";
  });
}

docForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const formData = new FormData();
  formData.append("title", document.getElementById("docTitle").value.trim());
  formData.append("category", document.getElementById("docCategory").value);
  formData.append("date", document.getElementById("docDate").value);
  formData.append("location", document.getElementById("docLocation").value.trim());
  formData.append("summary", document.getElementById("docSummary").value.trim());
  if (selectedPhotoFile) {
    formData.append("photo", selectedPhotoFile);
  }
  if (editingDocId && removeExistingPhoto && !selectedPhotoFile) {
    formData.append("removePhoto", "true");
  }

  const isEditing = Boolean(editingDocId);
  const url = isEditing ? `/api/docs/${encodeURIComponent(editingDocId)}` : "/api/docs";
  const method = isEditing ? "PUT" : "POST";

  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${getToken()}` },
    body: formData
  });
  const result = await res.json();
  if (!res.ok) {
    formFeedback.style.color = "#b91c1c";
    formFeedback.textContent = result.message || "Gagal menyimpan.";
    return;
  }

  docsData = result.docs || [];
  renderAdminList();
  exitEditMode(true);
  formFeedback.style.color = "#15803d";
  formFeedback.textContent = isEditing
    ? "Foto & dokumentasi berhasil diperbarui."
    : "Dokumentasi berhasil disimpan.";
});

if (adminDocsList) {
  adminDocsList.addEventListener("click", async (e) => {
    const editBtn = e.target.closest(".doc-edit-btn");
    if (editBtn) {
      enterEditMode(editBtn.dataset.editId);
      return;
    }

    const delBtn = e.target.closest(".doc-delete-btn");
    if (!delBtn) return;
    const id = delBtn.dataset.deleteId;
    const res = await fetch(`/api/docs/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${getToken()}` }
    });
    const result = await res.json();
    if (res.ok) {
      if (editingDocId === id) exitEditMode(true);
      docsData = result.docs || [];
      renderAdminList();
    }
  });
}

if (resetDocsBtn) {
  resetDocsBtn.addEventListener("click", async () => {
    const res = await fetch("/api/docs/reset", {
      method: "POST",
      headers: { Authorization: `Bearer ${getToken()}` }
    });
    const result = await res.json();
    if (res.ok) {
      exitEditMode(true);
      docsData = result.docs || [];
      renderAdminList();
    }
  });
}

const dateField = document.getElementById("docDate");
if (dateField) dateField.value = new Date().toISOString().split("T")[0];
checkSession();