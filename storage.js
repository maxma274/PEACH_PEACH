// ระบบจัดเก็บรูปภาพตัวอย่างใน IndexedDB (รองรับไฟล์ภาพขนาดใหญ่และใช้งานแบบออฟไลน์ได้)
const MediaStorage = (function () {
  const DB_NAME = "pea_knowledge_media_db";
  const DB_VERSION = 1;
  const STORE_NAME = "photos";

  function openDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
          store.createIndex("cardId", "cardId", { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function addPhoto({ cardId, caption, dataUrl, fileName }) {
    const db = await openDB();
    const record = {
      id: "img-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
      cardId,
      caption: caption || fileName || "ภาพตัวอย่างหน้างาน",
      fileName: fileName || "image.png",
      dataUrl,
      createdAt: new Date().toISOString()
    };
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).add(record);
      tx.oncomplete = () => resolve(record);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getAllPhotos() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async function deletePhoto(id) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function importPhotos(records) {
    if (!Array.isArray(records)) return 0;
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      records.forEach((rec) => {
        if (rec && rec.id && rec.cardId && rec.dataUrl) {
          store.put(rec);
        }
      });
      tx.oncomplete = () => resolve(records.length);
      tx.onerror = () => reject(tx.error);
    });
  }

  return {
    addPhoto,
    getAllPhotos,
    deletePhoto,
    importPhotos
  };
})();
