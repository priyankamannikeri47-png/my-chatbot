import { Pinecone, type Index } from "@pinecone-database/pinecone";
import { env, isPineconeConfigured, redactSecretFromMessage } from "../../config/env.ts";
import { getActiveEmbeddingInfo } from "../../services/embeddingService.ts";
import type { PineconeConnectionStatus } from "../../types/chat.ts";

let pineconeClient: Pinecone | null = null;

let lastPineconeStatus: {
  tested: boolean;
  connected: boolean;
  dimension: number | null;
  totalVectorCount: number | null;
  namespaceVectorCount: number | null;
  lastTestedAt: string | null;
  latencyMs: number | null;
  error: string | null;
} = {
  tested: false,
  connected: false,
  dimension: null,
  totalVectorCount: null,
  namespaceVectorCount: null,
  lastTestedAt: null,
  latencyMs: null,
  error: null,
};

export function getPineconeClient(): Pinecone {
  if (!isPineconeConfigured()) {
    throw new Error(
      "Pinecone credentials are not configured. Set PINECONE_API_KEY and PINECONE_INDEX in server environment variables.",
    );
  }
  if (!pineconeClient) {
    pineconeClient = new Pinecone({ apiKey: env.pineconeApiKey });
  }
  return pineconeClient;
}

export function getPineconeNamespaceIndex(): Index {
  const client = getPineconeClient();
  return client.index(env.pineconeIndex).namespace(env.pineconeNamespace);
}

export async function testPineconeConnection(): Promise<PineconeConnectionStatus> {
  if (!isPineconeConfigured()) {
    lastPineconeStatus = {
      tested: false,
      connected: false,
      dimension: null,
      totalVectorCount: null,
      namespaceVectorCount: null,
      lastTestedAt: new Date().toISOString(),
      latencyMs: null,
      error: null,
    };
    return getPineconeConnectionStatus();
  }

  const startedAt = Date.now();
  try {
    const client = getPineconeClient();
    const index = client.index(env.pineconeIndex);
    const stats = await index.describeIndexStats();

    const nsSummary = stats.namespaces?.[env.pineconeNamespace];
    lastPineconeStatus = {
      tested: true,
      connected: true,
      dimension: typeof stats.dimension === "number" ? stats.dimension : null,
      totalVectorCount: typeof stats.totalRecordCount === "number" ? stats.totalRecordCount : null,
      namespaceVectorCount:
        typeof nsSummary?.recordCount === "number" ? nsSummary.recordCount : 0,
      lastTestedAt: new Date().toISOString(),
      latencyMs: Date.now() - startedAt,
      error: null,
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : "Failed to connect to Pinecone index.";
    lastPineconeStatus = {
      tested: true,
      connected: false,
      dimension: null,
      totalVectorCount: null,
      namespaceVectorCount: null,
      lastTestedAt: new Date().toISOString(),
      latencyMs: Date.now() - startedAt,
      error: redactSecretFromMessage(rawMsg),
    };
    pineconeClient = null;
  }

  return getPineconeConnectionStatus();
}

export function getPineconeConnectionStatus(): PineconeConnectionStatus {
  const configured = isPineconeConfigured();
  const embedInfo = getActiveEmbeddingInfo();
  const activeRuntimeStore =
    env.vectorProvider === "pinecone" && configured && lastPineconeStatus.connected
      ? "pinecone"
      : "memory_fallback";

  let status: PineconeConnectionStatus["status"] = "not_configured";
  let message =
    "Pinecone credentials are not configured. Using local keyword retrieval in development mode.";

  if (configured) {
    if (!lastPineconeStatus.tested) {
      status = "configured_untested";
      message =
        env.vectorProvider === "pinecone"
          ? "Pinecone credentials are set. Run a connection test to verify index reachability and activate semantic RAG."
          : "Pinecone credentials are set, while VECTOR_PROVIDER=memory keeps local retrieval active until you set VECTOR_PROVIDER=pinecone and test.";
    } else if (lastPineconeStatus.connected) {
      status = "connected";
      message = `Connected to Pinecone index "${env.pineconeIndex}" (${lastPineconeStatus.latencyMs ?? 0} ms).`;
    } else {
      status = "error";
      message = lastPineconeStatus.error || "Pinecone connection test failed.";
    }
  }

  return {
    service: "pinecone",
    configured,
    tested: lastPineconeStatus.tested,
    connected: configured && lastPineconeStatus.tested && lastPineconeStatus.connected,
    status,
    vectorProviderEnv: env.vectorProvider,
    indexName: env.pineconeIndex || "(not set)",
    namespace: env.pineconeNamespace,
    embeddingProvider:
      embedInfo.provider === "none"
        ? "unconfigured"
        : `${embedInfo.provider} (${embedInfo.model})`,
    activeRuntimeStore,
    dimension: lastPineconeStatus.dimension,
    totalVectorCount: lastPineconeStatus.totalVectorCount,
    namespaceVectorCount: lastPineconeStatus.namespaceVectorCount,
    lastTestedAt: lastPineconeStatus.lastTestedAt,
    latencyMs: lastPineconeStatus.latencyMs,
    message,
    error: lastPineconeStatus.error,
  };
}
