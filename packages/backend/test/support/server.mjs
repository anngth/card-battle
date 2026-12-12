import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const backend = fileURLToPath(new URL("../../dist/index.js", import.meta.url));

export async function startTestServer(t) {
  assert(process.env.TEST_DATABASE_URL, "Set TEST_DATABASE_URL for a local PostgreSQL test instance");
  const databaseUrl = new URL(process.env.TEST_DATABASE_URL);
  assert(
    ["postgres:", "postgresql:"].includes(databaseUrl.protocol) &&
      ["127.0.0.1", "localhost"].includes(databaseUrl.hostname),
    "TEST_DATABASE_URL must use PostgreSQL on loopback",
  );

  const options = {
    host: databaseUrl.hostname,
    port: Number(databaseUrl.port || 5432),
    username: decodeURIComponent(databaseUrl.username),
    password: decodeURIComponent(databaseUrl.password),
    connect_timeout: 5,
    max: 1,
  };
  assert(options.username && options.password && options.password !== "postgres", "Use a test database role with a non-default password");

  const database = `tk_test_${randomUUID().replaceAll("-", "")}`;
  const admin = postgres({ ...options, database: decodeURIComponent(databaseUrl.pathname.slice(1)) || "postgres" });
  const cwd = await mkdtemp(join(tmpdir(), "tk-test-"));
  let created = false;
  let sql;
  let child;

  t.after(async () => {
    try {
      await stopServer(child);
    } finally {
      try {
        await sql?.end({ timeout: 3 });
        if (created) {
          await admin`DROP DATABASE ${admin(database)}`;
        }
      } finally {
        await admin.end({ timeout: 3 });
        await rm(cwd, { recursive: true, force: true });
      }
    }
  });

  await admin`CREATE DATABASE ${admin(database)}`;
  created = true;
  sql = postgres({ ...options, database });
  const env = {
    ...process.env,
    NODE_ENV: "production",
    HOST: "127.0.0.1",
    PORT: "0",
    DB_HOST: options.host,
    DB_PORT: String(options.port),
    DB_USER: options.username,
    DB_PASSWORD: options.password,
    DB_NAME: database,
    JWT_SECRET: randomBytes(32).toString("hex"),
    TRUST_PROXY: "false",
  };
  let origin;
  async function boot() {
    child = spawn(process.execPath, [backend], {
      cwd,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    origin = await getServerOrigin(child);
  }
  await boot();

  return {
    get origin() {
      return origin;
    },
    sql,
    async restart() {
      await stopServer(child);
      await boot();
    },
    async request(path, { method = "GET", token, body, status = 200 } = {}) {
      const response = await fetch(origin + path, {
        method,
        headers: {
          ...(token && { authorization: `Bearer ${token}` }),
          ...(body !== undefined && { "content-type": "application/json" }),
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(5000),
      });
      const data = await response.json();
      assert.equal(response.status, status, `${method} ${path}: ${data.error ?? response.statusText}`);
      return data;
    },
  };
}

async function getServerOrigin(child) {
  child.stderr.resume();
  const lines = createInterface({ input: child.stdout });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("Backend startup timed out")), 10000);
  const exited = once(child, "exit", { signal: controller.signal }).then(([code, signal]) => {
    throw new Error(`Backend exited before listening (code ${code}, signal ${signal}). Run npm run build before testing.`);
  });
  const listening = (async () => {
    for await (const line of lines) {
      const match = /Server listening at (http:\/\/127\.0\.0\.1:\d+)/.exec(line);
      if (match) return match[1];
    }
    return exited;
  })();
  try {
    return await Promise.race([exited, listening]);
  } finally {
    clearTimeout(timer);
    controller.abort();
    lines.close();
    child.stdout.resume();
  }
}

async function stopServer(child) {
  if (!child?.pid || child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, "exit");
  child.kill("SIGTERM");
  const timer = setTimeout(() => child.kill("SIGKILL"), 5000);
  try {
    await exited;
  } finally {
    clearTimeout(timer);
  }
}

export function register(request, username, faction) {
  const credentials = { email: `${username}@example.com`, password: "disposable-test-password" };
  return request("/api/v1/auth/register", {
    method: "POST",
    body: { username, faction, ...credentials },
  });
}

export async function getCollection(request, session) {
  const { collection } = await request(`/api/v1/cards/collection/${session.user.id}`, {
    token: session.accessToken,
  });
  return collection;
}
