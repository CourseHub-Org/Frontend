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
      const request = indexedDB.open("coursehub-offline", 1);
      request.onupgradeneeded = () => {
        const files = request.result.createObjectStore("files", { keyPath: "key" });
        files.createIndex("owner", "owner");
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
  const key = id => owner() + ":" + String(id);
  window.CourseHubOfflineStore = {
    owner, setOwner, hasOwner,
    list: () => transact("readonly", files => files.index("owner").getAll(owner())),
    keys: () => transact("readonly", files => files.index("owner").getAllKeys(owner())),
    get: id => transact("readonly", files => files.get(key(id))),
    put: file => transact("readwrite", files => files.put({ ...file, owner: owner(), key: key(file.id) })),
    remove: id => transact("readwrite", files => files.delete(key(id))),
  };
})();
