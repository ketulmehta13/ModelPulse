import { mkdir } from "node:fs/promises";
import { MongoMemoryServer } from "mongodb-memory-server";

// A real MongoDB that keeps its data in .dev-db, so no install or account is needed.
const dbPath = ".dev-db";
await mkdir(dbPath, { recursive: true });
const server = await MongoMemoryServer.create({
  instance: { port: 27027, ip: "127.0.0.1", dbPath, storageEngine: "wiredTiger" },
});
console.log(`Local MongoDB ready at ${server.getUri("modelpulse")} (Ctrl+C to stop)`);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, async () => {
    await server.stop({ doCleanup: false });
    process.exit(0);
  });
}
