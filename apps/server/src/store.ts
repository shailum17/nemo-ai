import { DatabaseSync } from "node:sqlite";
import { scrypt, randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { createClient } from "@supabase/supabase-js";
import {
  emptyData,
  stateSchema,
  type Versioned,
} from "../../../packages/shared/src/index.js";
import { demoData } from "./demo.js";

const derive = promisify(scrypt);
const random = () => randomBytes(32).toString("hex");
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
async function hash(password: string, salt: string) {
  return (await derive(password, salt, 64)) as Buffer;
}
export function fail(statusCode: number, message: string): never {
  throw Object.assign(new Error(message), { statusCode });
}

export function openStore(path: string) {
  const cloudUrl = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (Boolean(cloudUrl) !== Boolean(key))
    throw Error("Supply both Supabase settings or neither.");
  const cloud =
    cloudUrl && key
      ? createClient(cloudUrl, key, {
          auth: { autoRefreshToken: false, persistSession: false },
        })
      : null;
  const db = new DatabaseSync(cloud ? ":memory:" : path);
  db.exec(
    "PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY,email TEXT UNIQUE,salt TEXT,hash BLOB,data TEXT,version INTEGER DEFAULT 0,demo INTEGER); CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,owner TEXT REFERENCES accounts(id) ON DELETE CASCADE,expiry INTEGER);",
  );
  function session(id: string) {
    const token = random();
    db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
      digest(token),
      id,
      Date.now() + 30 * 86400000,
    );
    return { token };
  }
  async function verify(token: string) {
    if (cloud) {
      const { data, error } = await cloud.auth.getUser(token);
      if (error || !data.user) fail(401, "Please sign in again.");
      return data.user.id;
    }
    const result = db
      .prepare("SELECT owner FROM sessions WHERE token=? AND expiry>?")
      .get(digest(token), Date.now());
    if (!result) fail(401, "Please sign in again.");
    return String(result.owner);
  }
  async function signup(
    email: string,
    password: string,
    name: string,
    demo = false,
  ) {
    if (cloud) fail(400, "Use the configured cloud sign-in.");
    const id = random(),
      salt = random();
    const result = db
      .prepare(
        "INSERT OR IGNORE INTO accounts(id,email,salt,hash,data,demo) VALUES(?,?,?,?,?,?)",
      )
      .run(
        id,
        email,
        salt,
        await hash(password, salt),
        JSON.stringify(demo ? demoData() : emptyData(name)),
        Number(demo),
      );
    if (!result.changes) fail(409, "An account already uses this email.");
    return session(id);
  }
  async function check(email: string, password: string) {
    const row = db
      .prepare("SELECT id,hash,salt FROM accounts WHERE email=? AND demo=0")
      .get(email);
    const candidate = await hash(password, String(row?.salt ?? random()));
    if (!row || !timingSafeEqual(candidate, row.hash as Uint8Array))
      fail(401, "Check your email and password.");
    return String(row.id);
  }
  async function read(id: string): Promise<Versioned> {
    if (cloud) {
      const { data, error } = await cloud
        .from("workspaces")
        .select("data,version")
        .eq("user_id", id)
        .single();
      if (error) fail(500, "Workspace unavailable.");
      return {
        data: data.data ? stateSchema.parse(data.data) : emptyData(),
        version: data.version,
      };
    }
    const row = db
      .prepare("SELECT data,version FROM accounts WHERE id=?")
      .get(id);
    if (!row) fail(401, "Please sign in again.");
    return { data: JSON.parse(String(row.data)), version: Number(row.version) };
  }
  async function write(id: string, { data, version }: Versioned) {
    if (cloud) {
      const result = await cloud
        .from("workspaces")
        .update({ data, version: version + 1 })
        .eq("user_id", id)
        .eq("version", version)
        .select("version");
      if (result.error) fail(500, "Unable to save your changes.");
      if (result.data.length) return { version: version + 1 };
    } else if (
      db
        .prepare(
          "UPDATE accounts SET data=?,version=version+1 WHERE id=? AND version=?",
        )
        .run(JSON.stringify(data), id, version).changes
    )
      return { version: version + 1 };
    fail(
      409,
      "Your workspace changed on another device. Reload to get the latest version.",
    );
  }
  return {
    verify,
    read,
    write,
    signup,
    cloud: !!cloud,
    close: () => db.close(),
    demo: () => signup(random() + "@demo.invalid", random(), "Aanya", true),
    async login(email: string, password: string) {
      if (cloud) fail(400, "Use cloud sign-in.");
      return session(await check(email, password));
    },
    async logout(token: string, id: string) {
      if (!cloud) {
        db.prepare("DELETE FROM sessions WHERE token=?").run(digest(token));
        db.prepare("DELETE FROM accounts WHERE id=? AND demo=1").run(id);
      }
    },
    async password(id: string, current: string, password: string) {
      if (cloud) fail(400, "Use cloud account settings.");
      const email = String(
        db.prepare("SELECT email FROM accounts WHERE id=?").get(id)?.email,
      );
      await check(email, current);
      const salt = random();
      db.prepare("UPDATE accounts SET salt=?,hash=? WHERE id=?").run(
        salt,
        await hash(password, salt),
        id,
      );
      db.prepare("DELETE FROM sessions WHERE owner=?").run(id);
      return session(id);
    },
    async remove(id: string) {
      if (cloud) {
        const { error } = await cloud.auth.admin.deleteUser(id);
        if (error) fail(500, "Could not remove the account.");
      } else db.prepare("DELETE FROM accounts WHERE id=?").run(id);
    },
  };
}
