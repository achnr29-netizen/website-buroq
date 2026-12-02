
const { url, publishableKey, bucket = "buroq-photos" } = window.BUROQ_SUPABASE || {};
const sb = window.supabase.createClient(url, publishableKey);

let selectedPhotoFile = null;
let editingDocId = null;
let removeExistingPhoto = false;
let docsData = [];

const adminLoginCard = document.getElementById("adminLoginCard");
const adminDashboard = document.getElementById("adminDashboard");
const adminLoginForm = document.getElementById("adminLoginForm");
const adminEmailInput = document.getElementById("adminEmailInput");
const adminPasswordInput = document.getElementById("adminPasswordInput");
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

function extractStoragePath(imageUrl) {
  if (!imageUrl) return null;
  const marker = `/storage/v1/object/public/${bucket}/`;
  const idx = imageUrl.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(imageUrl.slice(idx + marker.length));
}

async function uploadPhoto(file) {
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  const filePath = `docs/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext || "jpg"}`;

  const { error } = await sb.storage.from(bucket).upload(filePath, file, {
    contentType: file.type,
    upsert: false
  });
  if (error) throw new Error(error.message);

  const { data } = sb.storage.from(bucket).getPublicUrl(filePath);
  return data.publicUrl;
}

async function deletePhoto(imageUrl) {
  const filePath = extractStoragePath(imageUrl);
  if (!filePath) return;
  await sb.storage.from(bucket).remove([filePath]);
}

async function loadDocs() {
  const { data, error } = await sb
    .from("docs")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    formFeedback.style.color = "#b91c1c";
    formFeedback.textContent = error.message;
    return;
  }

  docsData = (data || []).map((row) => ({
    id: row.id,
    title: row.title,
    category: row.category,
    date: row.date,
    location: row.location,
    image: row.image_url || "",
    summary: row.summary
  }));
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
  const { data } = await sb.auth.getSession();
  const isLoggedIn = Boolean(data && data.session);
  setAuthenticated(isLoggedIn);
  if (isLoggedIn) {
    loadDocs();
  }
}

adminLoginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = adminEmailInput.value.trim();
  const password = adminPasswordInput.value;
  if (!email || !password) return;

  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) {
    adminLoginError.style.color = "#b91c1c";
    adminLoginError.textContent = error.message || "Email atau password admin salah.";
    return;
  }

  adminLoginError.textContent = "";
  setAuthenticated(true);
  loadDocs();
});

if (adminLogoutBtn) {
  adminLogoutBtn.addEventListener("click", async () => {
    await sb.auth.signOut();
    exitEditMode(true);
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
  const title = document.getElementById("docTitle").value.trim();
  const category = document.getElementById("docCategory").value;
  const date = document.getElementById("docDate").value;
  const location = document.getElementById("docLocation").value.trim();
  const summary = document.getElementById("docSummary").value.trim();

  if (!title || !category || !date || !location || !summary) {
    formFeedback.style.color = "#b91c1c";
    formFeedback.textContent = "Harap lengkapi seluruh kolom wajib (*).";
    return;
  }

  try {
    if (editingDocId) {
      const existing = docsData.find((d) => d.id === editingDocId);
      let imageUrl = existing ? existing.image || "" : "";

      if (selectedPhotoFile) {
        if (imageUrl) await deletePhoto(imageUrl);
        imageUrl = await uploadPhoto(selectedPhotoFile);
      } else if (removeExistingPhoto) {
        if (imageUrl) await deletePhoto(imageUrl);
        imageUrl = "";
      }

      const { error } = await sb
        .from("docs")
        .update({ title, category, date, location, image_url: imageUrl, summary })
        .eq("id", editingDocId);

      if (error) throw new Error(error.message);

      exitEditMode(true);
      await loadDocs();
      formFeedback.style.color = "#15803d";
      formFeedback.textContent = "Foto & dokumentasi berhasil diperbarui.";
    } else {
      let imageUrl = "";
      if (selectedPhotoFile) {
        imageUrl = await uploadPhoto(selectedPhotoFile);
      }

      const newId = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const { error } = await sb.from("docs").insert({
        id: newId,
        title,
        category,
        date,
        location,
        image_url: imageUrl,
        summary
      });

      if (error) throw new Error(error.message);

      exitEditMode(true);
      await loadDocs();
      formFeedback.style.color = "#15803d";
      formFeedback.textContent = "Dokumentasi berhasil dipublikasikan.";
    }
  } catch (err) {
    formFeedback.style.color = "#b91c1c";
    formFeedback.textContent = err.message || "Gagal menyimpan data.";
  }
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
    const target = docsData.find((d) => d.id === id);

    if (target && target.image) {
      await deletePhoto(target.image);
    }
    const { error } = await sb.from("docs").delete().eq("id", id);
    if (!error) {
      if (editingDocId === id) exitEditMode(true);
      await loadDocs();
    }
  });
}

if (resetDocsBtn) {
  resetDocsBtn.addEventListener("click", async () => {
    for (const item of docsData) {
      if (item.image) await deletePhoto(item.image);
    }
    const { error } = await sb.from("docs").delete().neq("id", "");
    if (!error) {
      exitEditMode(true);
      await loadDocs();
    }
  });
}

const dateField = document.getElementById("docDate");
if (dateField) dateField.value = new Date().toISOString().split("T")[0];
checkSession();