// Isolated browser pilot. Never bundled into either client. Only the synthetic
// test origin may persist these test drafts. In production identity must come
// from an authenticated server session and be checked on each replay.
export async function pilot() {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open('yutori-synthetic-pilot', 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore('pending', { keyPath: ['owner', 'id'] });
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
  function transaction(action) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('pending', 'readwrite');
      const request = action(tx.objectStore('pending'));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  }
  function list(owner) {
    if (!owner) throw Error('No authenticated owner');
    return transaction((store) => store.getAll(IDBKeyRange.bound([owner], [owner, []])));
  }
  async function enqueue(owner, draft) {
    if (!owner || !draft.requestId) throw Error('Missing scope');
    // A second insert can never replace the original payload.
    return transaction((store) =>
      store.add({ owner, id: draft.requestId, draft, state: 'pending' })
    );
  }
  async function flush(owner, send) {
    for (const item of await list(owner)) {
      if (item.state !== 'pending') continue;
      const receipt = await send(owner, item.draft);
      if (receipt?.conflict) {
        await transaction((store) => store.put({ ...item, state: 'review' }));
      } else if (receipt?.id && typeof receipt.duplicate === 'boolean') {
        await transaction((store) => store.delete([owner, item.id]));
      } else throw Error('No receipt');
    }
  }
  return { list, enqueue, flush };
}
