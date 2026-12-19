import fs from "node:fs";
import path from "node:path";
import {
  applicationDefault,
  cert,
  getApps,
  initializeApp,
  type App,
  type ServiceAccount,
} from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

export const COLLECTIONS = {
  users: "users",
  movies: "movies",
  reviews: "reviews",
  cinemas: "cinemas",
  screens: "screens",
  seats: "seats",
  shows: "shows",
  seatHolds: "seatHolds",
  confirmedSeatLocks: "confirmedSeatLocks",
  bookings: "bookings",
  payments: "payments",
  webhookEvents: "webhookEvents",
} as const;

let cachedApp: App | null = null;
let cachedDb: Firestore | null = null;

function parseServiceAccountFromEnv(): ServiceAccount | null {
  const jsonRaw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (jsonRaw) {
    try {
      const parsed = JSON.parse(jsonRaw) as ServiceAccount & {
        project_id?: string;
        client_email?: string;
        private_key?: string;
      };
      return {
        projectId: parsed.projectId ?? parsed.project_id,
        clientEmail: parsed.clientEmail ?? parsed.client_email,
        privateKey: (parsed.privateKey ?? parsed.private_key)?.replace(
          /\\n/g,
          "\n"
        ),
      };
    } catch {
      throw new Error(
        "FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON."
      );
    }
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (projectId && clientEmail && privateKey) {
    return { projectId, clientEmail, privateKey };
  }

  const localPath = path.join(process.cwd(), "firebase-service-account.json");
  if (fs.existsSync(localPath)) {
    const parsed = JSON.parse(fs.readFileSync(localPath, "utf8")) as {
      project_id?: string;
      client_email?: string;
      private_key?: string;
    };
    return {
      projectId: parsed.project_id,
      clientEmail: parsed.client_email,
      privateKey: parsed.private_key,
    };
  }

  return null;
}

export function getFirebaseProjectId(): string {
  return process.env.FIREBASE_PROJECT_ID || "cineva-filmify-2026";
}

export function getFirebaseAdminApp(): App {
  if (cachedApp) return cachedApp;
  const existing = getApps();
  if (existing.length > 0) {
    cachedApp = existing[0];
    return cachedApp;
  }

  const projectId = getFirebaseProjectId();
  const serviceAccount = parseServiceAccountFromEnv();

  if (serviceAccount) {
    cachedApp = initializeApp({
      credential: cert(serviceAccount),
      projectId: serviceAccount.projectId || projectId,
    });
  } else if (process.env.FIRESTORE_EMULATOR_HOST) {
    cachedApp = initializeApp({ projectId });
  } else {
    cachedApp = initializeApp({
      credential: applicationDefault(),
      projectId,
    });
  }

  return cachedApp;
}

export function getFirestoreDb(): Firestore {
  if (cachedDb) return cachedDb;
  const db = getFirestore(getFirebaseAdminApp());
  try {
    db.settings({ ignoreUndefinedProperties: true });
  } catch {
    // settings() can only be called once before any Firestore read/write
  }
  cachedDb = db;
  return cachedDb;
}
