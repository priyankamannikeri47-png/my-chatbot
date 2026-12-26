import { env, isMongoConfigured } from "../../config/env.ts";
import { MemoryRepository } from "./memoryRepository.ts";
import {
  closeMongoConnection,
  getMongoConnectionStatus,
  testMongoConnection,
} from "./mongoClient.ts";
import { MongoRepository } from "./mongoRepository.ts";
import type { ConversationRepository } from "./types.ts";

const memoryRepository = new MemoryRepository();
const mongoRepository = new MongoRepository();

export function getActiveRepository(): ConversationRepository {
  const status = getMongoConnectionStatus();
  if (env.dbProvider === "mongodb" && isMongoConfigured() && status.connected) {
    return mongoRepository;
  }
  return memoryRepository;
}

export {
  closeMongoConnection,
  getMongoConnectionStatus,
  memoryRepository,
  mongoRepository,
  testMongoConnection,
};
export type { ConversationRepository } from "./types.ts";
