import { Injectable } from '@angular/core';
import { initializeApp, getApps } from 'firebase/app';
import {
  getFirestore,
  collection,
  getDocs,
  query,
  orderBy,
} from 'firebase/firestore';
import { getStorage, ref, getDownloadURL } from 'firebase/storage';
import { environment } from '../../environments/environment';

export interface UploadEntry {
  id: string;
  fullName: string;
  email: string | null;
  mobile: string | null;
  uploadedAt: string;
  storagePath: string;
  videoUrl?: string;
}

@Injectable({ providedIn: 'root' })
export class FirebaseService {
  // Reuse existing Firebase app instance if already initialized
  private app = getApps().length ? getApps()[0] : initializeApp(environment.firebase);
  private db = getFirestore(this.app);
  private storage = getStorage(this.app);

  async getUploads(): Promise<UploadEntry[]> {
    const q = query(
      collection(this.db, 'uploads'),
      orderBy('uploadedAt', 'desc')
    );
    const snapshot = await getDocs(q);

    const entries: UploadEntry[] = await Promise.all(
      snapshot.docs.map(async (doc) => {
        const data = doc.data() as Omit<UploadEntry, 'id' | 'videoUrl'>;
        const videoUrl = await getDownloadURL(ref(this.storage, data.storagePath));
        return { id: doc.id, ...data, videoUrl };
      })
    );

    return entries;
  }
}