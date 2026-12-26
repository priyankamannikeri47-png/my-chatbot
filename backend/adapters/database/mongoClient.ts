import { MongoClient, type Db } from "mongodb";
import { env, isMongoConfigured, redactSecretFromMessage } from "../../config/env.ts";
import type { MongoConnectionStatus } from "../../types/chat.ts";

export const MONGO_COLLECTIONS = [
  "users",
  "user_profiles",
  "user_preferences",
  "conversations",
  "messages",
  "uploaded_documents",
  "knowledge_documents",
] as const;

let client: MongoClient | null = null;
let cachedDb: Db | null = null;
let indexesEnsured = false;

let lastStatus: {
  tested: boolean;
  connected: boolean;
  lastTestedAt: string | null;
  latencyMs: number | null;
  error: string | null;
} = {
  tested: false,
  connected: false,
  lastTestedAt: null,
  latencyMs: null,
  error: null,
};

async function ensureIndexes(db: Db): Promise<void> {
  if (indexesEnsured) return;
  await Promise.all([
    db.collection("users").createIndex({ id: 1 }, { unique: true }),
    db.collection("users").createIndex({ email: 1 }, { unique: true }),
    db.collection("user_profiles").createIndex({ userId: 1 }, { unique: true }),
    db.collection("user_preferences").createIndex({ userId: 1 }, { unique: true }),
    db.collection("conversations").createIndex({ id: 1 }, { unique: true }),
    db.collection("conversations").createIndex({ userId: 1, pinned: -1, updatedAt: -1 }),
    db.collection("messages").createIndex({ id: 1 }, { unique: true }),
    db.collection("messages").createIndex({ conversationId: 1, createdAt: 1 }),
    db.collection("uploaded_documents").createIndex({ id: 1 }, { unique: true }),
    db.collection("uploaded_documents").createIndex({ userId: 1, updatedAt: -1 }),
    db.collection("knowledge_documents").createIndex({ id: 1 }, { unique: true }),
    db.collection("knowledge_documents").createIndex({ category: 1, updatedAt: -1 }),
  ]);
  indexesEnsured = true;
}

export async function getMongoDb(): Promise<Db> {
  if (!isMongoConfigured()) {
    throw new Error(
      "MONGODB_URI is not configured. Add a valid MongoDB connection string in server environment variables.",
    );
  }

  if (cachedDb && lastStatus.connected) {
    return cachedDb;
  }

  if (!client) {
    client = new MongoClient(env.mongodbUri, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
      maxPoolSize: 10,
    });
  }

  await client.connect();
  const db = client.db(env.mongodbDbName);
  await ensureIndexes(db);
  cachedDb = db;
  return db;
}

export async function testMongoConnection(): Promise<MongoConnectionStatus> {
  if (!isMongoConfigured()) {
    lastStatus = {
      tested: false,
      connected: false,
      lastTestedAt: new Date().toISOString(),
      latencyMs: null,
      error: null,
    };
    return getMongoConnectionStatus();
  }

  const startedAt = Date.now();
  try {
    // Always force a fresh ping check against the server
    if (!client) {
      client = new MongoClient(env.mongodbUri, {
        serverSelectionTimeoutMS: 5000,
        connectTimeoutMS: 5000,
        maxPoolSize: 10,
      });
    }
    await client.connect();
    const db = client.db(env.mongodbDbName);
    await db.command({ ping: 1 });
    await ensureIndexes(db);
    cachedDb = db;

    const latencyMs = Date.now() - startedAt;
    lastStatus = {
      tested: true,
      connected: true,
      lastTestedAt: new Date().toISOString(),
      latencyMs,
      error: null,
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : "Failed to connect to MongoDB.";
    lastStatus = {
      tested: true,
      connected: false,
      lastTestedAt: new Date().toISOString(),
      latencyMs: Date.now() - startedAt,
      error: redactSecretFromMessage(rawMsg),
    };
    cachedDb = null;
  }

  return getMongoConnectionStatus();
}

export async function closeMongoConnection(): Promise<void> {
  indexesEnsured = false;
  cachedDb = null;
  lastStatus = {
    tested: false,
    connected: false,
    lastTestedAt: null,
    latencyMs: null,
    error: null,
  };
  if (client) {
    await client.close().catch(() => {});
    client = null;
  }
}

export function getMongoConnectionStatus(): MongoConnectionStatus {
  const configured = isMongoConfigured();
  const activeRuntimeStore =
    env.dbProvider === "mongodb" && configured && lastStatus.connected
      ? "mongodb"
      : "memory_fallback";

  let status: MongoConnectionStatus["status"] = "not_configured";
  let message =
    "MongoDB credentials are not configured. Running cleanly in development memory mode.";

  if (configured) {
    if (!lastStatus.tested) {
      status = "configured_untested";
      message =
        env.dbProvider === "mongodb"
          ? "MONGODB_URI is configured. Run a connection test to verify and activate live persistence."
          : "MONGODB_URI is set, while DB_PROVIDER=memory keeps development mode active until you switch DB_PROVIDER=mongodb and test.";
    } else if (lastStatus.connected) {
      status = "connected";
      message = `Connected to MongoDB database "${env.mongodbDbName}" (${lastStatus.latencyMs ?? 0} ms).`;
    } else {
      status = "error";
      message = lastStatus.error || "MongoDB connection test failed.";
    }
  }

  return {
    service: "mongodb",
    configured,
    tested: lastStatus.tested,
    connected: configured && lastStatus.tested && lastStatus.connected,
    status,
    dbProviderEnv: env.dbProvider,
    databaseName: env.mongodbDbName,
    activeRuntimeStore,
    collections: [...MONGO_COLLECTIONS],
    lastTestedAt: lastStatus.lastTestedAt,
    latencyMs: lastStatus.latencyMs,
    message,
    error: lastStatus.error,
  };
}
