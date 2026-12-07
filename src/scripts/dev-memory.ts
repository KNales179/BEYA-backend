// Try the API without a real database: npm run dev:memory
// Starts a throwaway in-memory MongoDB (gone when this stops), the API on PORT, and prints invite codes.
import { MongoMemoryServer } from "mongodb-memory-server";

const mongo = await MongoMemoryServer.create();
process.env.MONGODB_URI = mongo.getUri();
process.env.ACCESS_TOKEN_SECRET ??= "dev-access-".padEnd(80, "x");
process.env.REFRESH_TOKEN_SECRET ??= "dev-refresh-".padEnd(80, "y");

const { connectToDatabase } = await import("../config/database.js");
const { app } = await import("../app.js");
const { env } = await import("../config/env.js");
const { createInvites } = await import("../modules/invites/invite.service.js");

await connectToDatabase();
const codes = await createInvites(5, "dev");
app.listen(env.PORT, () => {
  console.log(`\nBEYA API (in-memory database) on http://localhost:${env.PORT}`);
  console.log(`Invite codes:\n  ${codes.join("\n  ")}\n`);
});

const stop = async () => {
  await mongo.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
