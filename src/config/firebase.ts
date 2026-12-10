export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

const DEFAULT_PROJECT_ID = 'sitampan-v2-kahuripan';
const DEFAULT_SENDER_ID = '1049429956672';
const DEFAULT_STORAGE_BUCKET = 'sitampan-v2-kahuripan.firebasestorage.app';
const DEFAULT_API_KEY = 'AIzaSyBRxMorOgeoH5MOr9HZ8quz3tTpfuVWVaw';

export function getFirebaseWebConfig(): FirebaseWebConfig {
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() || DEFAULT_PROJECT_ID;
  return {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim() || DEFAULT_API_KEY,
    authDomain:
      import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || DEFAULT_STORAGE_BUCKET,
    messagingSenderId:
      import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || DEFAULT_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() || '',
  };
}

export function getFirebaseVapidKey(): string {
  return import.meta.env.VITE_FIREBASE_VAPID_KEY?.trim() || '';
}

export function isFirebaseWebPushConfigured(): boolean {
  const cfg = getFirebaseWebConfig();
  return Boolean(cfg.apiKey && cfg.projectId && cfg.messagingSenderId && cfg.appId);
}
