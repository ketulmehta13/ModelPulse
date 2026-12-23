import mongoose from "mongoose";
import { env } from "./env";

// Kept on globalThis so hot reloads and warm serverless calls share one connection.
const store = globalThis as typeof globalThis & { __mongo?: Promise<typeof mongoose> };

export function connectDb(uri?: string): Promise<typeof mongoose> {
  store.__mongo ??= mongoose
    .connect(uri ?? env().MONGODB_URI, { autoIndex: false, maxPoolSize: 5, serverSelectionTimeoutMS: 8_000 })
    .catch((error) => {
      store.__mongo = undefined; // let the next call retry
      throw error;
    });
  return store.__mongo;
}

export async function disconnectDb() {
  store.__mongo = undefined;
  await mongoose.disconnect();
}
