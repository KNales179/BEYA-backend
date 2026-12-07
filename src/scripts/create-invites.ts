// Makes invite codes for the beta: npm run invites -- 5 "Teachers at Rizal NHS"
import { connectToDatabase, disconnectFromDatabase } from "../config/database.js";
import { createInvites } from "../modules/invites/invite.service.js";

const count = Math.max(1, Math.min(100, Number(process.argv[2] ?? 1) || 1));
const note = process.argv[3] ?? "";

await connectToDatabase();
const codes = await createInvites(count, note);
console.log(`\nInvite codes (${codes.length}):\n${codes.join("\n")}\n`);
await disconnectFromDatabase();
