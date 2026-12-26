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
        if (!db.objectStoreNames.contains("snapshots")) {
          db.createObjectStore("snapshots", { keyPath: "owner" });
        }
        if (!db.objectStoreNames.contains("responses")) {
          const responses = db.createObjectStore("responses", { keyPath: "key" });
          responses.createIndex("owner", "owner");
        }
      };
      request.onsuccess = () => {
        request.result.onversionchange = () => request.result.close();
        resolve(request.result);
      };
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("تعذر فتح مساحة التخزين المحلية."));
    });
  }
  async function transact(storeName, mode, operation) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const request = operation(tx.objectStore(storeName));
      tx.oncomplete = () => { db.close(); resolve(request.result); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error || request.error); };
    });
  }
  const key = id => owner() + ":" + String(id);
  window.CourseHubOfflineStore = {
    owner, setOwner, hasOwner,
    list: () => transact("files", "readonly", files => files.index("owner").getAll(owner())),
    keys: () => transact("files", "readonly", files => files.index("owner").getAllKeys(owner())),
    get: id => transact("files", "readonly", files => files.get(key(id))),
    put: file => transact("files", "readwrite", files => files.put({ ...file, owner: owner(), key: key(file.id) })),
    remove: id => transact("files", "readwrite", files => files.delete(key(id))),
    getSnapshot: id => transact("snapshots", "readonly", snapshots => snapshots.get(id || owner())),
    putSnapshot: snapshot => transact("snapshots", "readwrite", snapshots => snapshots.put(snapshot)),
    getApiResponse: (path, id = owner()) => transact("responses", "readonly", responses => responses.get(`${id}|${path}`)),
    putApiResponse: (path, payload, id = owner()) => transact("responses", "readwrite", responses =>
      responses.put({ key: `${id}|${path}`, owner: id, path, payload, savedAt: new Date().toISOString() })),
  };
})();
