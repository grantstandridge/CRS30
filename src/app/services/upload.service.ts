import { Injectable } from '@angular/core';
import { initializeApp } from 'firebase/app';
import { getStorage, ref, uploadBytesResumable } from 'firebase/storage';
import { getFirestore, collection, addDoc } from 'firebase/firestore';
import { environment } from '../../environments/environment';

export interface UploadRecord {
  fullName: string;
  email: string;
  mobile: string;
  uploadedAt: Date;
}

@Injectable({ providedIn: 'root' })
export class UploadService {
  private app = initializeApp(environment.firebase);
  private storage = getStorage(this.app);
  private db = getFirestore(this.app);

  uploadVideo(
    videoBlob: Blob,
    record: UploadRecord,
    onProgress: (pct: number) => void
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const ext = videoBlob.type.includes('webm') ? 'webm' : 'mp4';
      const timestamp = record.uploadedAt.toISOString().replace(/[:.]/g, '-');
      const safeName = record.fullName.replace(/\s+/g, '_').toLowerCase();
      const fileName = `uploads/${timestamp}_${safeName}.${ext}`;

      const storageRef = ref(this.storage, fileName);
      const uploadTask = uploadBytesResumable(storageRef, videoBlob);

      uploadTask.on(
        'state_changed',
        (snapshot) => {
          const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
          onProgress(pct);
        },
        (error) => reject(error),
        async () => {
          try {
            await addDoc(collection(this.db, 'uploads'), {
              fullName: record.fullName,
              email: record.email || null,
              mobile: record.mobile || null,
              uploadedAt: record.uploadedAt.toISOString(),
              storagePath: fileName,
            });
            resolve();
          } catch (err) {
            console.error( 'upload/store error:', err );
            reject(err);
          }
        }
      );
    });
  }
}
