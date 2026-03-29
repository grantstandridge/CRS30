# Video Uploader — Setup Guide

A lightweight Angular 18 app for collecting video clips with uploader details.
All clips land in **Firebase Storage** and metadata in **Firestore** — both visible
only to you in the Firebase Console.

---

## Stack

| Layer | Tech |
|---|---|
| Frontend | Angular 21.2 (standalone, zoneless) |
| Video storage | Firebase Storage (free Spark plan: 5 GB) |
| Metadata | Firestore (free: 1 GB stored, 50k reads/day) |
| Hosting (optional) | Firebase Hosting (free) |

---

## 1 — Create a Firebase project

1. Go to https://console.firebase.google.com
2. Click **Add project** → name it (e.g. `clipdrop`) → Continue
3. Disable Google Analytics if you don't need it → **Create project**

---

## 2 — Enable Storage & Firestore

### Firebase Storage
1. Sidebar → **Storage** → **Get started**
2. Choose **Start in production mode** (you'll lock it down in the next step)
3. Pick the region closest to you → **Done**

### Firestore
1. Sidebar → **Firestore Database** → **Create database**
2. Choose **Production mode** → select region → **Enable**

---

## 3 — Set security rules (IMPORTANT — locks uploads to write-only)

### Storage rules  
In the Firebase Console → Storage → Rules, paste:

```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /uploads/{file} {
      allow write: if request.resource.size < 500 * 1024 * 1024  // 500 MB max
                   && request.resource.contentType.matches('video/.*');
      allow read: if false;   // only you can read via the Console
    }
  }
}
```

### Firestore rules  
In Firestore → Rules:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /uploads/{doc} {
      allow create: if true;   // anyone can submit
      allow read, update, delete: if false;  // only you via Console
    }
  }
}
```

---

## 4 — Get your Firebase config

1. Project Settings (gear icon) → **Your apps** → click **</>** (Web)
2. Register app (any nickname) → copy the `firebaseConfig` object

Paste the values into `src/environments/environment.ts`:

```ts
export const environment = {
  production: false,
  firebase: {
    apiKey: 'AIza...',
    authDomain: 'your-project.firebaseapp.com',
    projectId: 'your-project',
    storageBucket: 'your-project.appspot.com',
    messagingSenderId: '123456',
    appId: '1:123:web:abc',
  },
};
```

---

## 5 — Run locally

Requires **Node.js 20.19+ or 22.12+** (Angular 21 requirement).

```bash
npm install
npm start
# → http://localhost:4200
```

---

## 6 — Deploy (optional, free)

```bash
npm install -g @angular/cli firebase-tools
ng build --configuration=production
firebase login
firebase init hosting   # set public dir to: dist/video-uploader/browser
firebase deploy
# → https://your-project.web.app
```

---

## Viewing submissions

- **Videos**: Firebase Console → Storage → `uploads/` folder
- **Metadata** (name, email, mobile, timestamp): Firebase Console → Firestore → `uploads` collection

Each Firestore document contains:
```json
{
  "fullName": "Jane Smith",
  "email": "jane@example.com",
  "mobile": "+1 555 000 0000",
  "uploadedAt": "2025-03-04T14:22:00.000Z",
  "storagePath": "uploads/2025-03-04_jane_smith.webm"
}
```

---

## Free tier limits (Firebase Spark plan)

| Resource | Free limit |
|---|---|
| Storage | 5 GB |
| Firestore reads | 50,000/day |
| Firestore writes | 20,000/day |
| Hosting bandwidth | 10 GB/month |

More than enough for personal/small-scale use.
