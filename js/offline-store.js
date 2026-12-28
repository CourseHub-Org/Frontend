(() => {
  const ownerKey = "coursehub_offline_owner";
  function owner() {
    try { return localStorage.getItem(ownerKey) || "guest"; } catch (_) { return "guest"; }
  }
  function hasOwner() { return owner().startsWith("user:") && owner().length > 5; }
  function setOwner(id) {
    try {
      if (id == null) localStorage.removeItem(ownerKey);
      else localStorage.setItem(ownerKey, "user:" + String(id));
    } catch (_) {}
  }
  function database() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("coursehub-offline", 3);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("files")) {
          const files = db.createObjectStore("files", { keyPath: "key" });
          files.createIndex("owner", "owner");
        }
        if (!db.objectStoreNames.contains("responses")) db.createObjectStore("responses", { keyPath: "key" });
        if (!db.objectStoreNames.contains("notes")) {
          const notes = db.createObjectStore("notes", { keyPath: "key" });
          notes.createIndex("owner", "owner");
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("تعذر فتح مساحة التخزين المحلية."));
    });
  }
  async function transact(mode, operation) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("files", mode);
      const request = operation(tx.objectStore("files"));
      tx.oncomplete = () => { db.close(); resolve(request.result); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error || request.error); };
    });
  }
  async function getApiResponse(key) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("responses", "readonly");
      const request = tx.objectStore("responses").get(key);
      tx.oncomplete = () => { db.close(); resolve(request.result || null); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error || request.error); };
    });
  }
  async function putApiResponse(response) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("responses", "readwrite");
      const responses = tx.objectStore("responses");
      responses.put(response);
      const all = responses.getAll();
      all.onsuccess = () => {
        const oldest = (all.result || []).sort((left, right) => left.savedAt - right.savedAt);
        oldest.slice(0, Math.max(0, oldest.length - 100)).forEach(item => responses.delete(item.key));
      };
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
    });
  }
  function transactNotes(mode, operation) {
    return new Promise(async (resolve, reject) => {
      let db;
      try { db = await database(); } catch (error) { reject(error); return; }
      const tx = db.transaction("notes", mode);
      let request;
      try { request = operation(tx.objectStore("notes")); } catch (error) { db.close(); reject(error); return; }
      tx.oncomplete = () => { db.close(); resolve(request?.result); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error || request?.error); };
    });
  }
  const key = id => owner() + ":" + String(id);
  window.CourseHubOfflineStore = {
    owner, setOwner, hasOwner,
    list: () => transact("readonly", files => files.index("owner").getAll(owner())),
    keys: () => transact("readonly", files => files.index("owner").getAllKeys(owner())),
    get: id => transact("readonly", files => files.get(key(id))),
    put: file => transact("readwrite", files => files.put({ ...file, owner: owner(), key: key(file.id) })),
    remove: id => transact("readwrite", files => files.delete(key(id))),
    getApiResponse,
    putApiResponse,
    getNote: id => transactNotes("readonly", notes => notes.get(key("note:" + id))),
    listNotes: () => transactNotes("readonly", notes => notes.index("owner").getAll(owner())),
    putNote: (id, text, title) => transactNotes("readwrite", notes => notes.put({
      key: key("note:" + id), owner: owner(), resourceId: String(id), title: String(title || "ملف دراسي"), text: String(text || ""), updatedAt: new Date().toISOString(),
    })),
    removeNote: id => transactNotes("readwrite", notes => notes.delete(key("note:" + id))),
  };
})();
