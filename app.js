(function () {
  const titleEl = document.getElementById("site-title");
  const subtitleEl = document.getElementById("site-subtitle");
  const noticeEl = document.getElementById("site-notice");
  const navEl = document.getElementById("sidebar-nav");
  const mainEl = document.getElementById("main-content");
  const searchInput = document.getElementById("search-input");
  const clearSearchBtn = document.getElementById("clear-search");
  const adminToggleBtn = document.getElementById("admin-toggle-btn");

  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxCaption = document.getElementById("lightbox-caption");
  const lightboxClose = document.getElementById("lightbox-close");
  const lightboxBackdrop = lightbox.querySelector(".lightbox-backdrop");

  let activeSectionId = SITE_DATA.sections[0].id;
  let searchQuery = "";
  let isAdminMode = false;
  let cachedPhotos = [];
  const checkedIds = new Set(JSON.parse(localStorage.getItem("pea_checklist") || "[]"));

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function initMeta() {
    titleEl.textContent = SITE_DATA.meta.title;
    subtitleEl.textContent = SITE_DATA.meta.subtitle;
    noticeEl.textContent = SITE_DATA.meta.notice;
  }

  function getAllCardOptions() {
    const options = [];
    // จัดกลุ่มหมวดที่ 5 (ตัวอย่างการละเมิด) ไว้ด้านบนสุดเพื่อความสะดวก
    const orderedSections = [
      ...SITE_DATA.sections.filter((s) => s.id === "violation-examples"),
      ...SITE_DATA.sections.filter((s) => s.id !== "violation-examples")
    ];
    orderedSections.forEach((sec) => {
      if (!sec.cards) return;
      sec.cards.forEach((card) => {
        options.push({
          id: card.id,
          label: `${sec.navLabel} — ${card.title}`
        });
      });
    });
    return options;
  }

  async function refreshPhotos() {
    try {
      cachedPhotos = await MediaStorage.getAllPhotos();
    } catch (err) {
      console.error("Failed to load photos:", err);
      cachedPhotos = [];
    }
  }

  function openLightbox(src, caption) {
    lightboxImg.src = src;
    lightboxCaption.textContent = caption || "";
    lightbox.hidden = false;
  }

  function closeLightbox() {
    lightbox.hidden = true;
    lightboxImg.src = "";
  }

  lightboxClose.addEventListener("click", closeLightbox);
  lightboxBackdrop.addEventListener("click", closeLightbox);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !lightbox.hidden) closeLightbox();
  });

  function renderNav() {
    navEl.innerHTML = "";
    SITE_DATA.sections.forEach((sec) => {
      const btn = document.createElement("button");
      btn.className =
        "nav-btn" + (sec.id === activeSectionId && !searchQuery && !isAdminMode ? " active" : "");
      btn.innerHTML = `<span>${sec.icon}</span><span>${sec.navLabel}</span>`;
      btn.addEventListener("click", () => {
        isAdminMode = false;
        adminToggleBtn.classList.remove("active");
        activeSectionId = sec.id;
        searchQuery = "";
        searchInput.value = "";
        clearSearchBtn.hidden = true;
        renderNav();
        renderContent();
      });
      navEl.appendChild(btn);
    });
  }

  function createCardsHtml(cards) {
    return cards
      .map((card) => {
        const photos = cachedPhotos.filter((p) => p.cardId === card.id);
        const galleryHtml =
          photos.length > 0
            ? `
          <div class="uploaded-gallery-wrap">
            <p class="gallery-title">📷 ภาพถ่ายตัวอย่างที่อัปโหลด (${photos.length} รูป) — คลิกเพื่อขยาย</p>
            <div class="photo-gallery">
              ${photos
                .map(
                  (p) => `
                <div class="photo-thumb" data-photo-id="${p.id}">
                  <img src="${p.dataUrl}" alt="${escapeHtml(p.caption)}" />
                  <div class="photo-thumb-cap">${escapeHtml(p.caption)}</div>
                </div>
              `
                )
                .join("")}
            </div>
          </div>
        `
            : "";

        return `
      <article class="card">
        <span class="badge">${card.badge}</span>
        <h3>${card.title}</h3>
        ${card.diagramHtml ? `<div class="diagram-box">${card.diagramHtml}</div>` : ""}
        ${galleryHtml}
        <div class="item-list">
          ${card.items
            .map(
              (item) => `
            <div class="item-box">
              <h4>${item.heading}</h4>
              <p>${item.body}</p>
            </div>
          `
            )
            .join("")}
        </div>
      </article>
    `;
      })
      .join("");
  }

  function bindGalleryClicks() {
    document.querySelectorAll(".photo-thumb").forEach((thumb) => {
      thumb.addEventListener("click", () => {
        const photo = cachedPhotos.find((p) => p.id === thumb.dataset.photoId);
        if (photo) openLightbox(photo.dataUrl, photo.caption);
      });
    });
  }

  function renderSearchResults() {
    const q = searchQuery.trim().toLowerCase();
    const matchedCards = [];

    SITE_DATA.sections.forEach((sec) => {
      if (!sec.cards) return;
      sec.cards.forEach((card) => {
        const matchedItems = card.items.filter(
          (item) =>
            item.heading.toLowerCase().includes(q) ||
            item.body.toLowerCase().includes(q) ||
            card.title.toLowerCase().includes(q)
        );
        if (matchedItems.length > 0) {
          matchedCards.push({
            ...card,
            badge: `${sec.navLabel} • ${card.badge}`,
            items: matchedItems
          });
        }
      });
    });

    if (matchedCards.length === 0) {
      mainEl.innerHTML = `
        <div class="empty-state">
          <h3>ไม่พบข้อมูลที่ตรงกับ "${escapeHtml(searchQuery)}"</h3>
          <p>ลองใช้คำค้นหาอื่น เช่น มิเตอร์, ซีล, ต่อตรง, CT, ค่าเสียหาย</p>
        </div>
      `;
      return;
    }

    mainEl.innerHTML = `
      <div class="section-header">
        <h2>ผลการค้นหา: "${escapeHtml(searchQuery)}"</h2>
        <p>พบ ${matchedCards.length} หมวดย่อยที่เกี่ยวข้อง</p>
      </div>
      ${createCardsHtml(matchedCards)}
    `;
    bindGalleryClicks();
  }

  function renderChecklistSection(sec) {
    const total = sec.checklistItems.length;
    const done = sec.checklistItems.filter((i) => checkedIds.has(i.id)).length;
    const pct = total ? Math.round((done / total) * 100) : 0;

    mainEl.innerHTML = `
      <div class="section-header">
        <h2>${sec.icon} ${sec.title}</h2>
        <p>${sec.description}</p>
      </div>

      <article class="card">
        <span class="badge">เครื่องมือหน้างาน</span>
        <h3>เช็กลิสต์ตรวจสอบมิเตอร์เบื้องต้น</h3>
        <div class="checklist-header">
          <span class="progress-text">ตรวจสอบแล้ว ${done} / ${total} รายการ (${pct}%)</span>
          <button id="reset-checklist" class="reset-btn">ล้างรายการที่ติ๊ก</button>
        </div>
        <div class="progress-bar"><div class="progress-fill" style="width: ${pct}%"></div></div>
        <div id="checklist-container">
          ${sec.checklistItems
            .map((item) => {
              const isChecked = checkedIds.has(item.id);
              return `
              <label class="check-row ${isChecked ? "checked" : ""}">
                <input type="checkbox" data-id="${item.id}" ${isChecked ? "checked" : ""} />
                <span>${item.text}</span>
              </label>
            `;
            })
            .join("")}
        </div>
      </article>

      <article class="card">
        <span class="badge">FAQ</span>
        <h3>คำถามที่พบบ่อย</h3>
        ${sec.faqs
          .map(
            (faq) => `
          <details class="faq-item">
            <summary>${faq.q}</summary>
            <p>${faq.a}</p>
          </details>
        `
          )
          .join("")}
      </article>
    `;

    document.querySelectorAll("#checklist-container input[type='checkbox']").forEach((cb) => {
      cb.addEventListener("change", (e) => {
        const id = e.target.dataset.id;
        if (e.target.checked) checkedIds.add(id);
        else checkedIds.delete(id);
        localStorage.setItem("pea_checklist", JSON.stringify([...checkedIds]));
        renderChecklistSection(sec);
      });
    });

    document.getElementById("reset-checklist").addEventListener("click", () => {
      checkedIds.clear();
      localStorage.removeItem("pea_checklist");
      renderChecklistSection(sec);
    });
  }

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }

  function renderAdminView(statusMessage = "") {
    const cardOptions = getAllCardOptions();
    const cardLabelMap = Object.fromEntries(cardOptions.map((c) => [c.id, c.label]));

    mainEl.innerHTML = `
      <div class="section-header">
        <h2>⚙️ ระบบผู้ดูแล (Admin) — อัปโหลดรูปตัวอย่างหน้างาน</h2>
        <p>อัปโหลดรูปภาพจริงเพื่อนำไปแสดงในหัวข้อต่าง ๆ (จัดเก็บในเบราว์เซอร์เครื่องนี้ และสามารถ Export สำรองข้อมูลได้)</p>
      </div>

      ${statusMessage ? `<div class="status-msg" style="margin-bottom:16px;">${escapeHtml(statusMessage)}</div>` : ""}

      <article class="card">
        <span class="badge">อัปโหลดรูปภาพใหม่</span>
        <h3>เพิ่มรูปตัวอย่างเข้าสู่หมวดความรู้</h3>
        <form id="admin-upload-form" class="admin-form">
          <div class="form-row">
            <label for="target-card">เลือกหัวข้อที่จะแสดงรูปภาพ</label>
            <select id="target-card">
              ${cardOptions.map((opt) => `<option value="${opt.id}">${escapeHtml(opt.label)}</option>`).join("")}
            </select>
          </div>

          <div class="form-row">
            <label for="photo-caption">คำอธิบายภาพ (ไม่บังคับ — หากเว้นว่างจะใช้ชื่อไฟล์)</label>
            <input type="text" id="photo-caption" placeholder="เช่น ภาพหน้างานลักลอบต่อตรงสายเมนก่อนเข้ามิเตอร์" />
          </div>

          <div class="form-row">
            <label>เลือกรูปภาพ (รองรับเลือกหลายรูปพร้อมกัน หรือลากไฟล์มาวาง)</label>
            <label class="dropzone" id="dropzone">
              <input type="file" id="photo-files" accept="image/*" multiple />
              <strong>คลิกเพื่อเลือกรูปภาพ</strong> หรือลากไฟล์มาวางที่นี่ (.jpg, .png, .webp)
              <div id="selected-files-info" style="margin-top:6px;font-size:0.85rem;"></div>
            </label>
          </div>

          <div>
            <button type="submit" class="primary-btn">บันทึกรูปภาพ</button>
          </div>
        </form>
      </article>

      <article class="card">
        <span class="badge">จัดการรูปภาพ</span>
        <div class="admin-toolbar">
          <h3 style="margin:0;">รูปภาพที่อัปโหลดแล้ว (${cachedPhotos.length} รูป)</h3>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" id="export-photos-btn" class="secondary-btn">⬇️ Export สำรองข้อมูล (.json)</button>
            <label class="secondary-btn" style="cursor:pointer;">
              ⬆️ Import ข้อมูลรูป (.json)
              <input type="file" id="import-photos-input" accept=".json" hidden />
            </label>
          </div>
        </div>

        <div id="admin-photo-list">
          ${
            cachedPhotos.length === 0
              ? `<p style="color:var(--muted);margin:0;">ยังไม่มีรูปภาพที่อัปโหลด</p>`
              : cachedPhotos
                  .slice()
                  .reverse()
                  .map(
                    (p) => `
              <div class="admin-photo-item">
                <img src="${p.dataUrl}" alt="${escapeHtml(p.caption)}" />
                <div class="admin-photo-info">
                  <strong>${escapeHtml(p.caption)}</strong>
                  <span>หัวข้อ: ${escapeHtml(cardLabelMap[p.cardId] || p.cardId)}</span>
                </div>
                <button type="button" class="danger-btn" data-delete-id="${p.id}">ลบ</button>
              </div>
            `
                  )
                  .join("")
          }
        </div>
      </article>
    `;

    const fileInput = document.getElementById("photo-files");
    const dropzone = document.getElementById("dropzone");
    const filesInfo = document.getElementById("selected-files-info");
    let pendingFiles = [];

    function updatePendingInfo(files) {
      pendingFiles = Array.from(files || []).filter((f) => f.type.startsWith("image/"));
      filesInfo.textContent =
        pendingFiles.length > 0 ? `เลือกแล้ว ${pendingFiles.length} ไฟล์: ${pendingFiles.map((f) => f.name).join(", ")}` : "";
    }

    fileInput.addEventListener("change", (e) => updatePendingInfo(e.target.files));

    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("dragover");
    });
    dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("dragover");
      updatePendingInfo(e.dataTransfer.files);
    });

    document.getElementById("admin-upload-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (pendingFiles.length === 0) {
        alert("กรุณาเลือกรูปภาพอย่างน้อย 1 รูปก่อนบันทึก");
        return;
      }
      const cardId = document.getElementById("target-card").value;
      const caption = document.getElementById("photo-caption").value.trim();

      for (const file of pendingFiles) {
        const dataUrl = await fileToDataUrl(file);
        await MediaStorage.addPhoto({
          cardId,
          caption: caption || file.name,
          fileName: file.name,
          dataUrl
        });
      }
      await refreshPhotos();
      renderAdminView(`บันทึกรูปภาพสำเร็จ ${pendingFiles.length} รูป สามารถเปิดดูได้ที่หมวดเนื้อหาที่เลือก`);
    });

    document.querySelectorAll("[data-delete-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await MediaStorage.deletePhoto(btn.dataset.deleteId);
        await refreshPhotos();
        renderAdminView("ลบรูปภาพเรียบร้อยแล้ว");
      });
    });

    document.getElementById("export-photos-btn").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(cachedPhotos, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "pea-example-photos.json";
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById("import-photos-input").addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const records = JSON.parse(text);
        const count = await MediaStorage.importPhotos(records);
        await refreshPhotos();
        renderAdminView(`นำเข้าข้อมูลรูปภาพสำเร็จ ${count} รายการ`);
      } catch (err) {
        alert("ไฟล์ JSON ไม่ถูกต้อง");
      }
    });
  }

  function renderContent() {
    if (isAdminMode) {
      renderAdminView();
      return;
    }

    if (searchQuery.trim()) {
      renderSearchResults();
      return;
    }

    const sec = SITE_DATA.sections.find((s) => s.id === activeSectionId) || SITE_DATA.sections[0];

    if (sec.id === "overview") {
      mainEl.innerHTML = `
        <div class="section-header">
          <h2>${sec.icon} ${sec.title}</h2>
          <p>${sec.description}</p>
        </div>
        <div class="highlights-grid">
          ${sec.highlights
            .map(
              (h) => `
            <div class="highlight-card">
              <div class="highlight-label">${h.label}</div>
              <div class="highlight-value">${h.value}</div>
              <div class="highlight-detail">${h.detail}</div>
            </div>
          `
            )
            .join("")}
        </div>
        <div class="quick-grid">
          ${sec.quickLinks
            .map(
              (q) => `
            <button class="quick-card" data-target="${q.target}">
              <h3>${q.title}</h3>
              <p>${q.desc}</p>
            </button>
          `
            )
            .join("")}
        </div>
      `;

      document.querySelectorAll(".quick-card").forEach((card) => {
        card.addEventListener("click", () => {
          activeSectionId = card.dataset.target;
          renderNav();
          renderContent();
        });
      });
      return;
    }

    if (sec.id === "checklist") {
      renderChecklistSection(sec);
      return;
    }

    mainEl.innerHTML = `
      <div class="section-header">
        <h2>${sec.icon} ${sec.title}</h2>
        <p>${sec.description}</p>
      </div>
      ${createCardsHtml(sec.cards || [])}
    `;
    bindGalleryClicks();
  }

  adminToggleBtn.addEventListener("click", () => {
    isAdminMode = !isAdminMode;
    adminToggleBtn.classList.toggle("active", isAdminMode);
    renderNav();
    renderContent();
  });

  searchInput.addEventListener("input", (e) => {
    isAdminMode = false;
    adminToggleBtn.classList.remove("active");
    searchQuery = e.target.value;
    clearSearchBtn.hidden = !searchQuery;
    renderNav();
    renderContent();
  });

  clearSearchBtn.addEventListener("click", () => {
    searchQuery = "";
    searchInput.value = "";
    clearSearchBtn.hidden = true;
    renderNav();
    renderContent();
  });

  async function bootstrap() {
    initMeta();
    await refreshPhotos();
    renderNav();
    renderContent();
  }

  bootstrap();
})();
