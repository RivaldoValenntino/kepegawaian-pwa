import axios from 'axios';
import { apiClient, extractApiErrorMessage } from '../lib/apiClient';
import { PhotoQueueItem } from '../types/api';
import { dataUrlToBlob } from './attendanceService';

const DB_NAME = 'tk_pwa_upload_queue_db';
const STORE_NAME = 'photo_queue';
const DB_VERSION = 1;
const MAX_ATTEMPTS = 5;

type QueueListener = (items: PhotoQueueItem[]) => void;
type QueueErrorListener = (message: string) => void;

const listeners = new Set<QueueListener>();
const errorListeners = new Set<QueueErrorListener>();
let memoryQueue: PhotoQueueItem[] = [];
let processing = false;
let drainRequested = false;

export function subscribePhotoQueueErrors(listener: QueueErrorListener): () => void {
  errorListeners.add(listener);
  return () => {
    errorListeners.delete(listener);
  };
}

function openQueueDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readAllItems(): Promise<PhotoQueueItem[]> {
  const db = await openQueueDb();
  if (!db) return [...memoryQueue];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as PhotoQueueItem[]) || [];
        memoryQueue = rows;
        resolve(rows);
      };
      req.onerror = () => resolve([...memoryQueue]);
    } catch {
      resolve([...memoryQueue]);
    }
  });
}

async function putItem(item: PhotoQueueItem): Promise<void> {
  const idx = memoryQueue.findIndex((i) => i.id === item.id);
  if (idx >= 0) memoryQueue[idx] = item;
  else memoryQueue.push(item);

  const db = await openQueueDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function deleteItem(id: string): Promise<void> {
  memoryQueue = memoryQueue.filter((i) => i.id !== id);
  const db = await openQueueDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function notifyListeners(): Promise<void> {
  const items = await readAllItems();
  for (const listener of listeners) {
    listener(items);
  }
}

export function subscribePhotoQueue(listener: QueueListener): () => void {
  listeners.add(listener);
  void readAllItems().then(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function getPendingPhotoUploads(): Promise<PhotoQueueItem[]> {
  return readAllItems();
}

export async function clearPhotoUploadQueue(): Promise<void> {
  memoryQueue = [];
  const db = await openQueueDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }
  await notifyListeners();
}

async function uploadSingleItem(item: PhotoQueueItem): Promise<void> {
  const form = new FormData();
  form.append('type', item.type);
  form.append('method', item.method);
  if (item.location !== undefined) {
    form.append('location', String(item.location));
  }
  form.append('latitude', String(item.latitude));
  form.append('longitude', String(item.longitude));
  form.append('precise_location', String(item.preciseLocation));
  form.append('accuracy', String(item.accuracy));
  form.append('captured_at', item.capturedAtWib);
  form.append('watermarked', '1');

  const timestampTag = item.createdAt || Date.now();
  const faceBlob = dataUrlToBlob(item.faceDataUrl);
  form.append('filename_image', faceBlob, `wajah_${item.method.toLowerCase()}_${timestampTag}.jpg`);

  if (item.locationDataUrl) {
    const locBlob = dataUrlToBlob(item.locationDataUrl);
    form.append('filename_location', locBlob, `kondisi_${item.method.toLowerCase()}_${timestampTag}.jpg`);
  }

  if (item.letterDataUrl) {
    const letterBlob = dataUrlToBlob(item.letterDataUrl);
    const ext = item.letterMimeType?.includes('png') ? 'png' : 'jpg';
    const name = item.letterFileName || `surat_${timestampTag}.${ext}`;
    form.append('filename_letter', letterBlob, name);
  }

  await apiClient.post('/api/v3/mobile/upload-foto', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000,
  });
}

export async function enqueuePhotoUpload(
  item: Omit<PhotoQueueItem, 'attempts' | 'lastError' | 'createdAt'>
): Promise<void> {
  const fullItem: PhotoQueueItem = {
    ...item,
    attempts: 0,
    lastError: null,
    createdAt: Date.now(),
  };
  await putItem(fullItem);
  await notifyListeners();
  void processPhotoUploadQueue();
}

export async function processPhotoUploadQueue(onItemCompleted?: () => void): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  if (processing) {
    drainRequested = true;
    return;
  }

  processing = true;
  try {
    do {
      drainRequested = false;
      const items = await readAllItems();
      for (const item of items) {
        if (item.attempts >= MAX_ATTEMPTS) continue;
        try {
          await uploadSingleItem(item);
          await deleteItem(item.id);
          onItemCompleted?.();
        } catch (err) {
          const isOfflineOrNetworkError =
            (typeof navigator !== 'undefined' && navigator.onLine === false) ||
            (axios.isAxiosError(err) && !err.response);

          if (isOfflineOrNetworkError) {
            const msg = extractApiErrorMessage(err, 'Gagal upload foto');
            await putItem({
              ...item,
              attempts: item.attempts + 1,
              lastError: msg,
            });
          } else {
            // Server menolak/gagal memproses gambar (mis. 400 foto luar belum lengkap atau storage error):
            // beritahu subscriber error bila 400/403 lalu bersihkan item agar antrean tidak tersangkut.
            const status = axios.isAxiosError(err) ? err.response?.status : undefined;
            const errData = axios.isAxiosError(err)
              ? (err.response?.data as { code?: string; reason?: string; message?: string } | undefined)
              : undefined;
            const errCode = errData?.code || errData?.reason;
            if (
              status === 400 ||
              status === 403 ||
              errCode === 'OUTSIDE_THREE_PHOTOS_INCOMPLETE' ||
              errCode === 'outside_three_photos_required'
            ) {
              const serverMsg = extractApiErrorMessage(
                err,
                'Upload foto presensi ditolak oleh server.'
              );
              errorListeners.forEach((cb) => cb(serverMsg));
            }
            await deleteItem(item.id);
            onItemCompleted?.();
          }
        }
      }
    } while (drainRequested && (typeof navigator === 'undefined' || navigator.onLine !== false));
  } finally {
    processing = false;
    await notifyListeners();
  }
}
