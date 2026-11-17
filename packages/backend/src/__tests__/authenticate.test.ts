import { describe, it, expect, beforeAll, afterAll } from "vitest";
import Fastify from "fastify";
import jwt from "@fastify/jwt";
import { registerAuthenticate } from "../plugins/authenticate";

describe("fastify.authenticate", () => {
  const app = Fastify();

  beforeAll(async () => {
    await app.register(jwt, { secret: "test-secret-test-secret-test-secret" });
    registerAuthenticate(app);
    app.get("/p", { preHandler: app.authenticate }, async () => ({ ok: true }));
    await app.ready();
  });
  afterAll(() => app.close());

  const get = (token?: string) =>
    app.inject({
      method: "GET",
      url: "/p",
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });

  it("rejects missing token with 401", async () => {
    expect((await get()).statusCode).toBe(401);
  });
  it("rejects garbage token with 401", async () => {
    expect((await get("nope")).statusCode).toBe(401);
  });
  it("rejects refresh tokens with 401", async () => {
    const t = app.jwt.sign({ userId: "u", type: "refresh" });
    expect((await get(t)).statusCode).toBe(401);
  });
  it("rejects untyped legacy tokens with 401", async () => {
    const t = app.jwt.sign({ userId: "u", username: "x" });
    expect((await get(t)).statusCode).toBe(401);
  });
  it("accepts access tokens", async () => {
    const t = app.jwt.sign({ userId: "u", type: "access" });
    expect((await get(t)).statusCode).toBe(200);
  });
});
