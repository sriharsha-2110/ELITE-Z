const SHARE_DB_NAME = 'elitez-share-queue';
const SHARE_STORE_NAME = 'items';

export interface SharedQueueItem {
  id: string;
  batchId: string;
  createdAt: number;
  name: string;
  type: string;
  size: number;
  file: File | Blob | null;
  meta: {
    title: string;
    text: string;
    url: string;
  };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(SHARE_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(SHARE_STORE_NAME)) {
        db.createObjectStore(SHARE_STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function getSharedQueueItems(): Promise<SharedQueueItem[]> {
  if (typeof indexedDB === 'undefined') return [];
  const db = await openDb();
  try {
    return await new Promise<SharedQueueItem[]>((resolve, reject) => {
      const tx = db.transaction(SHARE_STORE_NAME, 'readonly');
      const store = tx.objectStore(SHARE_STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as SharedQueueItem[]) || [];
        rows.sort((a, b) => a.createdAt - b.createdAt);
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export async function removeSharedQueueItem(id: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SHARE_STORE_NAME, 'readwrite');
      tx.objectStore(SHARE_STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function clearSharedQueue(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SHARE_STORE_NAME, 'readwrite');
      tx.objectStore(SHARE_STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export function queueItemToFile(item: SharedQueueItem): File | null {
  if (item.file instanceof File) {
    return item.file;
  }
  if (item.file instanceof Blob) {
    return new File([item.file], item.name || 'shared-file', {
      type: item.type || item.file.type || 'application/octet-stream',
    });
  }
  if (item.meta.text || item.meta.url || item.meta.title) {
    const content = [item.meta.title, item.meta.text, item.meta.url].filter(Boolean).join('\n');
    const safeName = (item.meta.title || 'shared-note')
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .slice(0, 60);
    return new File([content], `${safeName}.txt`, { type: 'text/plain' });
  }
  return null;
}
