import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { AddressInfo } from "node:net";

import { MongoMemoryServer } from "mongodb-memory-server";

// The whole API against a throwaway in-memory MongoDB: sign-up with an invite, email links, sessions
// and workspace sync. Nothing touches a real database.

const mongo = await MongoMemoryServer.create();
Object.assign(process.env, {
  NODE_ENV: "test",
  MONGODB_URI: mongo.getUri(),
  ACCESS_TOKEN_SECRET: "a".repeat(64),
  REFRESH_TOKEN_SECRET: "b".repeat(64),
  FRONTEND_URL: "http://localhost:5173",
  INVITE_ONLY: "true",
  BREVO_API_KEY: "",
});

// Emails go to the console without Brevo: keep them to follow their links.
const mails: string[] = [];
const log = console.log;
console.log = (...args: unknown[]) => {
  const text = args.join(" ");
  if (text.includes("--- Email")) mails.push(text);
  else log(...args);
};
const lastLink = (kind: "verify-email" | "reset-password") => {
  const pattern = kind === "verify-email" ? /\/verify-email\?token=([\w-]+)/ : /\/reset-password\?token=([\w-]+)/;
  const m = [...mails].reverse().map((x) => x.match(pattern)).find(Boolean);
  return m?.[1] ?? "";
};

const { connectToDatabase, disconnectFromDatabase } = await import("../src/config/database.js");
const { app } = await import("../src/app.js");
const { createInvites } = await import("../src/modules/invites/invite.service.js");

let base = "";
let server: ReturnType<typeof app.listen>;

/** A tiny client that keeps the refresh cookie, like a browser on one device. */
function device() {
  let cookie = "";
  let token = "";
  const call = async (method: string, path: string, body?: unknown) => {
    const response = await fetch(base + path, {
      method,
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}), ...(cookie ? { cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = response.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const json = (await response.json().catch(() => ({}))) as { data?: { accessToken?: string } } & Record<string, unknown>;
    if (json.data?.accessToken) token = json.data.accessToken;
    return { status: response.status, json: json as Record<string, any> };
  };
  return { call, signOutLocally: () => ((token = ""), (cookie = "")) };
}

const password = "Kamagong#2026x";
const workspace = (firstName: string) => ({
  teacher: { id: "t1", honorific: "Ma'am", firstName, lastName: "Cruz", school: "Test HS" },
  schoolYear: { id: "sy", label: "2026–2027", start: "2026-06-15", end: "2027-03-31", periods: [] },
  sections: [],
  learners: [],
  classes: [],
  tasks: [],
  scores: {},
  attendance: {},
  note: "",
});

before(async () => {
  await connectToDatabase();
  server = app.listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
});

after(async () => {
  server.close();
  await disconnectFromDatabase();
  await mongo.stop();
  console.log = log;
});

describe("BEYA API", () => {
  const a = device();
  const b = device();
  const signup = { firstName: "Bea", lastName: "Cruz", email: "bea@example.com", password };

  it("needs an invite code to sign up, and uses each code once", async () => {
    assert.equal((await a.call("POST", "/auth/register", signup)).status, 400);
    const [code] = await createInvites(1);
    const ok = await a.call("POST", "/auth/register", { ...signup, inviteCode: code });
    assert.equal(ok.status, 201);
    assert.equal(ok.json.data.user.emailVerified, false);
    const again = await b.call("POST", "/auth/register", { ...signup, email: "other@example.com", inviteCode: code });
    assert.equal(again.status, 400);
  });

  it("confirms the email with the link sent at sign-up, once", async () => {
    const token = lastLink("verify-email");
    assert.ok(token);
    assert.equal((await a.call("POST", "/auth/verify-email", { token })).status, 200);
    assert.equal((await a.call("POST", "/auth/verify-email", { token })).status, 400);
    assert.equal((await a.call("GET", "/auth/me")).json.data.user.emailVerified, true);
  });

  it("saves the workspace with revisions and refuses a save from an out-of-date copy", async () => {
    assert.equal((await a.call("GET", "/workspace")).json.data.workspace, null);
    const first = await a.call("PUT", "/workspace", { revision: 0, data: workspace("Bea") });
    assert.equal(first.status, 200);
    assert.equal(first.json.data.revision, 1);
    assert.equal((await a.call("PUT", "/workspace", { revision: 1, data: workspace("Bea 2") })).json.data.revision, 2);
    const stale = await a.call("PUT", "/workspace", { revision: 1, data: workspace("Old") });
    assert.equal(stale.status, 409);
    assert.equal(stale.json.data.revision, 2);
    assert.equal(stale.json.data.workspace.teacher.firstName, "Bea 2");
    assert.equal((await a.call("PUT", "/workspace", { revision: 2, data: { hello: 1 } })).status, 400);
  });

  it("keeps each teacher's workspace to themselves", async () => {
    const [code] = await createInvites(1);
    assert.equal((await b.call("POST", "/auth/register", { ...signup, email: "liza@example.com", inviteCode: code })).status, 201);
    assert.equal((await b.call("GET", "/workspace")).json.data.workspace, null);
    assert.equal((await b.call("GET", "/workspace")).status, 200);
  });

  it("signs in again with the refresh cookie, and lists the device", async () => {
    const refreshed = await a.call("POST", "/auth/refresh");
    assert.equal(refreshed.status, 200);
    const sessions = (await a.call("GET", "/auth/sessions")).json.data.sessions as Array<{ current: boolean }>;
    assert.equal(sessions.filter((s) => s.current).length, 1);
  });

  it("resets a forgotten password through the emailed link and signs every device out", async () => {
    const other = device();
    assert.equal((await other.call("POST", "/auth/login", { email: signup.email, password })).status, 200);
    assert.equal((await a.call("POST", "/auth/forgot-password", { email: signup.email })).status, 200);
    assert.equal((await a.call("POST", "/auth/forgot-password", { email: "nobody@example.com" })).status, 200);
    const token = lastLink("reset-password");
    assert.equal((await a.call("POST", "/auth/reset-password", { token, password: "Narra#2027yy" })).status, 200);
    assert.equal((await other.call("POST", "/auth/refresh")).status, 401);
    assert.equal((await a.call("POST", "/auth/login", { email: signup.email, password })).status, 401);
    assert.equal((await a.call("POST", "/auth/login", { email: signup.email, password: "Narra#2027yy" })).status, 200);
  });
});
