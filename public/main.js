const API_BASE = "";

const { url, publishableKey } = window.BUROQ_SUPABASE || {};
const sb = window.supabase.createClient(url, publishableKey);

let docsData = [];
let activeCategory = "Semua";

function normalizeDoc(row = {}) {
  return {
    id: String(row.id || ""),
    title: String(row.title || ""),
    category: String(row.category || ""),
    date: String(row.date || ""),
    location: String(row.location || ""),
    image: String(row.image_url || ""),
    summary: String(row.summary || "")
  };
}

async function fetchPublicDocs() {
  const { data, error } = await sb
    .from("docs")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Gagal memuat dokumentasi:", error.message);
    docsData = [];
  } else {
    docsData = Array.isArray(data) ? data.map(normalizeDoc) : [];
  }

  renderDocs();
  updateStats();
}

// Panggil fetchPublicDocs() saat halaman siap
fetchPublicDocs();

const docsGrid = document.getElementById("docsGrid");
const filterBar = document.getElementById("filterBar");
const statTotalKegiatan = document.getElementById("statTotalKegiatan");
const navToggle = document.getElementById("navToggle");
const navMenu = document.getElementById("navMenu");
const yearNow = document.getElementById("yearNow");

const detailModal = document.getElementById("detailModal");
const modalClose = document.getElementById("modalClose");
const modalImage = document.getElementById("modalImage");
const modalCategory = document.getElementById("modalCategory");
const modalTitle = document.getElementById("modalTitle");
const modalDate = document.getElementById("modalDate");
const modalLocation = document.getElementById("modalLocation");
const modalSummary = document.getElementById("modalSummary");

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
    if (!res.ok) throw new Error("Gagal memuat data");
    const list = await res.json();
    docsData = Array.isArray(list) ? list : [];
    renderDocs();
  } catch {
    docsGrid.innerHTML =
      '<p style="color:#b91c1c;grid-column:1/-1;">Gagal terhubung ke server backend.</p>';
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
            </div>
            <div class="doc-card-actions">
              <button type="button" class="doc-open-btn" data-id="${escapeHTML(item.id)}">
                Lihat Detail &rarr;
              </button>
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
  modalSummary.textContent = item.summary;

  detailModal.classList.add("open");
  detailModal.setAttribute("aria-hidden", "false");
  modalClose.focus();
}

function closeModal() {
  detailModal.classList.remove("open");
  detailModal.setAttribute("aria-hidden", "true");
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

docsGrid.addEventListener("click", (e) => {
  const openBtn = e.target.closest(".doc-open-btn");
  if (openBtn) openModal(openBtn.dataset.id);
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

navToggle.addEventListener("click", () => {
  const isOpen = navMenu.classList.toggle("open");
  navToggle.setAttribute("aria-expanded", String(isOpen));
});

navMenu.querySelectorAll("a").forEach((item) => {
  item.addEventListener("click", () => {
    navMenu.classList.remove("open");
    navToggle.setAttribute("aria-expanded", "false");
  });
});

if (yearNow) {
  yearNow.textContent = String(new Date().getFullYear());
}

fetchDocs();
