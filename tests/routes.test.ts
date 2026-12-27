import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as sessionPOST } from "@/app/api/session/route";
import { GET as projectsGET, POST as projectsPOST } from "@/app/api/projects/route";
import { DELETE as projectDELETE, GET as projectGET, PATCH as projectPATCH } from "@/app/api/projects/[id]/route";
import { POST as generatePOST } from "@/app/api/projects/[id]/generate/route";
import { PATCH as directionPATCH } from "@/app/api/directions/[id]/route";
import { POST as regeneratePOST } from "@/app/api/directions/[id]/regenerate/route";
import { POST as undoPOST } from "@/app/api/directions/[id]/undo/route";
import { GET as savedGET, POST as savedPOST } from "@/app/api/saved/route";
import { DELETE as savedDELETE } from "@/app/api/saved/[id]/route";
import { GET as profileGET, PUT as profilePUT } from "@/app/api/profile/route";
import { ensureSession } from "@/lib/api-client";
import { createProject, getProjectView, saveGeneration } from "@/lib/db/queries";
import { LIMITS } from "@/lib/limits";
import { COOKIE_NAME, signWorkspaceId } from "@/lib/session";
import { brief, directions } from "./helpers/ai";
import { newWorkspace, useTestDb } from "./helpers/db";

const SECRET = "route-test-secret-route-test-secret-123";
let close: () => Promise<void>;

beforeAll(async () => {
  close = (await useTestDb()).close;
});
afterAll(async () => close());
beforeEach(() => {
  vi.stubEnv("COOKIE_SECRET", SECRET);
  // No provider keys: AI calls fail locally as `auth`, with no network.
  vi.stubEnv("APP_GEMINI_API_KEY", "");
  vi.stubEnv("GROQ_API_KEY", "");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

interface Opts {
  cookie?: string;
  body?: unknown;
  raw?: string;
  ip?: string;
  headers?: Record<string, string>;
}
const req = (method: string, path: string, o: Opts = {}) =>
  new Request(`http://localhost${path}`, {
    method,
    headers: {
      ...(o.cookie ? { cookie: o.cookie } : {}),
      ...(o.ip ? { "x-forwarded-for": o.ip } : {}),
      ...(o.body !== undefined || o.raw !== undefined ? { "content-type": "application/json" } : {}),
      ...o.headers,
    },
    body: o.raw ?? (o.body !== undefined ? JSON.stringify(o.body) : undefined),
  });
const idCtx = (id: string) => ({ params: Promise.resolve({ id }) });

/** Starts a session through the real route and returns the cookie header to send back. */
async function session(): Promise<string> {
  const res = await sessionPOST(req("POST", "/api/session"));
  const set = res.headers.get("set-cookie") ?? "";
  return set.split(";")[0];
}
const errorCode = async (res: Response) => (await res.json()).error.code;

describe("session route", () => {
  it("sets a signed, httpOnly, Secure, SameSite=Lax cookie once", async () => {
    const res = await sessionPOST(req("POST", "/api/session"));
    const set = res.headers.get("set-cookie") ?? "";
    expect(res.status).toBe(200);
    expect(set).toContain(`${COOKIE_NAME}=`);
    expect(set).toMatch(/HttpOnly/i);
    expect(set).toMatch(/Secure/i);
    expect(set).toMatch(/SameSite=lax/i);
    // Calling again with the cookie keeps the same workspace and sets nothing new.
    const again = await sessionPOST(req("POST", "/api/session", { cookie: set.split(";")[0] }));
    expect(again.headers.get("set-cookie")).toBeNull();
  });

  it("replaces a tampered cookie with a fresh workspace", async () => {
    const res = await sessionPOST(req("POST", "/api/session", { cookie: `${COOKIE_NAME}=forged.value` }));
    expect(res.headers.get("set-cookie")).toContain(`${COOKIE_NAME}=`);
  });

  it("enforces per-IP rate limit on un-cookied session mints", async () => {
    const ip = "198.51.100.42";
    for (let i = 1; i <= 20; i++) {
      const res = await sessionPOST(req("POST", "/api/session", { ip }));
      expect(res.status, `mint ${i}`).toBe(200);
    }
    const blocked = await sessionPOST(req("POST", "/api/session", { ip }));
    expect(blocked.status).toBe(429);
    expect(await errorCode(blocked)).toBe("RATE_LIMITED");
    expect(blocked.headers.get("retry-after")).toBe("600");
  });
});

describe("authorisation", () => {
  it("rejects requests without a session", async () => {
    for (const res of [
      await projectsGET(req("GET", "/api/projects")),
      await projectsPOST(req("POST", "/api/projects", { body: brief })),
      await savedGET(req("GET", "/api/saved")),
      await profileGET(req("GET", "/api/profile")),
    ]) {
      expect(res.status).toBe(400);
      expect(await errorCode(res)).toBe("VALIDATION");
    }
  });

  it("rejects a forged cookie", async () => {
    const forged = `${COOKIE_NAME}=${crypto.randomUUID()}.AAAA`;
    expect((await projectsGET(req("GET", "/api/projects", { cookie: forged }))).status).toBe(400);
  });

  it("gives another workspace the same 404 as a missing project", async () => {
    const a = await session();
    const b = await session();
    const created = await projectsPOST(req("POST", "/api/projects", { cookie: a, body: brief }));
    expect(created.status).toBe(201);
    const { id } = await created.json();

    const missing = crypto.randomUUID();
    for (const target of [id, missing]) {
      const res = await projectGET(req("GET", `/api/projects/${target}`, { cookie: b }), idCtx(target));
      expect(res.status).toBe(404);
      expect(await errorCode(res)).toBe("NOT_FOUND");
    }
    expect((await projectPATCH(req("PATCH", `/api/projects/${id}`, { cookie: b, body: { status: "ready" } }), idCtx(id))).status).toBe(404);
    expect((await projectDELETE(req("DELETE", `/api/projects/${id}`, { cookie: b }), idCtx(id))).status).toBe(404);
    expect((await generatePOST(req("POST", `/api/projects/${id}/generate`, { cookie: b }), idCtx(id))).status).toBe(404);
    expect((await directionPATCH(req("PATCH", `/api/directions/${missing}`, { cookie: b, body: { description: "x" } }), idCtx(missing))).status).toBe(404);

    // The owner still sees it, untouched.
    const own = await projectGET(req("GET", `/api/projects/${id}`, { cookie: a }), idCtx(id));
    expect(own.status).toBe(200);
    expect((await own.json()).project.status).toBe("draft");
  });

  it("treats an id that is not a UUID as not found", async () => {
    const c = await session();
    const res = await projectGET(req("GET", "/api/projects/not-a-uuid", { cookie: c }), idCtx("not-a-uuid"));
    expect(res.status).toBe(404);
  });

  it("returns 404 NOT_FOUND when regenerating or undoing another workspace's direction", async () => {
    const owner = await newWorkspace();
    const other = await session();
    const projectId = await createProject(owner, brief);
    await saveGeneration(owner, projectId, { provider: "gemini", model: "m", brief, data: directions() });
    const dirId = (await getProjectView(owner, projectId)).generation!.directions[0].id;

    for (const res of [
      await regeneratePOST(req("POST", `/api/directions/${dirId}/regenerate`, { cookie: other, body: { section: "titles" } }), idCtx(dirId)),
      await undoPOST(req("POST", `/api/directions/${dirId}/undo`, { cookie: other, body: { section: "titles" } }), idCtx(dirId)),
    ]) {
      expect(res.status).toBe(404);
      expect(await errorCode(res)).toBe("NOT_FOUND");
    }
  });
});

describe("validation", () => {
  it("rejects a bad brief, bad JSON and oversized bodies with VALIDATION", async () => {
    const c = await session();
    const short = await projectsPOST(req("POST", "/api/projects", { cookie: c, body: { ...brief, synopsis: "too short" } }));
    expect(short.status).toBe(400);
    expect((await short.json()).error.message).toMatch(/at least 20/);

    const notJson = await projectsPOST(req("POST", "/api/projects", { cookie: c, raw: "{nope" }));
    expect(notJson.status).toBe(400);

    const huge = await projectsPOST(req("POST", "/api/projects", { cookie: c, raw: JSON.stringify({ x: "a".repeat(70_000) }) }));
    expect(huge.status).toBe(400);
    expect((await huge.json()).error.message).toMatch(/too large/);
  });

  it("rejects a multi-byte UTF-8 body that exceeds bodyMaxBytes despite fitting in UTF-16 length", async () => {
    const c = await session();
    const raw = JSON.stringify({ x: "न".repeat(25_000) });
    expect(raw.length).toBeLessThanOrEqual(LIMITS.bodyMaxBytes);
    expect(Buffer.byteLength(raw, "utf8")).toBeGreaterThan(LIMITS.bodyMaxBytes);

    const res = await projectsPOST(req("POST", "/api/projects", { cookie: c, raw }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error.code).toBe("VALIDATION");
    expect(body.error.message).toMatch(/too large/);
  });

  it("rejects an empty or unknown direction patch", async () => {
    const c = await session();
    const id = crypto.randomUUID();
    expect((await directionPATCH(req("PATCH", `/api/directions/${id}`, { cookie: c, body: {} }), idCtx(id))).status).toBe(400);
    expect(
      (await directionPATCH(req("PATCH", `/api/directions/${id}`, { cookie: c, body: { titles: ["a", "b"] } }), idCtx(id))).status,
    ).toBe(400);
  });

  it("rejects a profile link that is not https://", async () => {
    const c = await session();
    const bad = await profilePUT(
      req("PUT", "/api/profile", {
        cookie: c,
        body: { studioName: "S", defaultLanguage: "English", defaultTone: "", links: [{ label: "x", url: "http://example.com" }], hashtags: [] },
      }),
    );
    expect(bad.status).toBe(400);
    expect((await bad.json()).error.message).toMatch(/https/);
    const javascript = await profilePUT(
      req("PUT", "/api/profile", {
        cookie: c,
        body: { studioName: "S", defaultLanguage: "English", defaultTone: "", links: [{ label: "x", url: "javascript:alert(1)" }], hashtags: [] },
      }),
    );
    expect(javascript.status).toBe(400);
  });

  it("saves a profile and normalises hashtags", async () => {
    const c = await session();
    const ok = await profilePUT(
      req("PUT", "/api/profile", {
        cookie: c,
        body: { studioName: "S", defaultLanguage: "English", defaultTone: "", links: [{ label: "Site", url: "https://example.com" }], hashtags: ["cue", "#Film"] },
      }),
    );
    expect(ok.status).toBe(200);
    expect((await ok.json()).profile.hashtags).toEqual(["#cue", "#Film"]);
    const read = await (await profileGET(req("GET", "/api/profile", { cookie: c }))).json();
    expect(read.profile.links).toEqual([{ label: "Site", url: "https://example.com" }]);
  });

  it("saves and removes an item, and refuses a bad one", async () => {
    const c = await session();
    const made = await savedPOST(req("POST", "/api/saved", { cookie: c, body: { type: "title", content: { text: "Hello" } } }));
    expect(made.status).toBe(201);
    const { item } = await made.json();
    expect((await savedPOST(req("POST", "/api/saved", { cookie: c, body: { type: "title", content: { text: "a<b" } } }))).status).toBe(400);
    expect((await savedDELETE(req("DELETE", `/api/saved/${item.id}`, { cookie: c }), idCtx(item.id))).status).toBe(200);
    expect((await savedDELETE(req("DELETE", `/api/saved/${item.id}`, { cookie: c }), idCtx(item.id))).status).toBe(404);
  });

  it("rejects cross-origin and cross-site POST /api/projects requests", async () => {
    const c = await session();
    const badOrigin = await projectsPOST(
      req("POST", "/api/projects", { cookie: c, body: brief, headers: { origin: "https://evil.example" } }),
    );
    expect(badOrigin.status).toBe(400);
    expect(await errorCode(badOrigin)).toBe("VALIDATION");

    const crossSite = await projectsPOST(
      req("POST", "/api/projects", { cookie: c, body: brief, headers: { "sec-fetch-site": "cross-site" } }),
    );
    expect(crossSite.status).toBe(400);
    expect(await errorCode(crossSite)).toBe("VALIDATION");
  });

  it("rejects non-JSON Content-Type with VALIDATION", async () => {
    const c = await session();
    const res = await projectsPOST(
      req("POST", "/api/projects", { cookie: c, body: brief, headers: { "content-type": "text/plain" } }),
    );
    expect(res.status).toBe(400);
    expect(await errorCode(res)).toBe("VALIDATION");
  });

  it("sets Cache-Control: private, no-store and Vary: Cookie on private and error responses", async () => {
    const c = await session();
    const ok = await projectsGET(req("GET", "/api/projects", { cookie: c }));
    expect(ok.status).toBe(200);
    expect(ok.headers.get("cache-control")).toBe("private, no-store");
    expect(ok.headers.get("vary")).toBe("Cookie");

    const err = await projectsGET(req("GET", "/api/projects"));
    expect(err.status).toBe(400);
    expect(err.headers.get("cache-control")).toBe("private, no-store");
    expect(err.headers.get("vary")).toBe("Cookie");
  });

  it("filters the project list from query params", async () => {
    const c = await session();
    await projectsPOST(req("POST", "/api/projects", { cookie: c, body: { ...brief, title: "Findable" } }));
    await projectsPOST(req("POST", "/api/projects", { cookie: c, body: { ...brief, type: "film", title: "Other" } }));
    const hit = await (await projectsGET(req("GET", "/api/projects?q=find&type=music", { cookie: c }))).json();
    expect(hit.projects.map((p: { title: string }) => p.title)).toEqual(["Findable"]);
    expect((await projectsGET(req("GET", "/api/projects?type=podcast", { cookie: c }))).status).toBe(400);
  });
});

describe("AI routes", () => {
  it("answers AI_UNAVAILABLE when both providers fail, then RATE_LIMITED after 10 requests from one IP", async () => {
    const c = await session();
    const created = await projectsPOST(req("POST", "/api/projects", { cookie: c, body: brief }));
    const { id } = await created.json();
    const ip = "203.0.113.77";

    for (let i = 1; i <= 10; i++) {
      const res = await generatePOST(req("POST", `/api/projects/${id}/generate`, { cookie: c, ip }), idCtx(id));
      expect(res.status, `request ${i}`).toBe(503);
      expect(await errorCode(res)).toBe("AI_UNAVAILABLE");
    }
    const eleventh = await generatePOST(req("POST", `/api/projects/${id}/generate`, { cookie: c, ip }), idCtx(id));
    expect(eleventh.status).toBe(429);
    expect(await errorCode(eleventh)).toBe("RATE_LIMITED");
    expect(eleventh.headers.get("retry-after")).toBe("600");
    expect(eleventh.headers.get("cache-control")).toBe("private, no-store");
    expect(eleventh.headers.get("vary")).toBe("Cookie");

    // A different IP is not affected.
    const other = await generatePOST(req("POST", `/api/projects/${id}/generate`, { cookie: c, ip: "203.0.113.78" }), idCtx(id));
    expect(other.status).toBe(503);
  });

  it("checks ownership before spending rate limit on someone else's project", async () => {
    const a = await session();
    const b = await session();
    const { id } = await (await projectsPOST(req("POST", "/api/projects", { cookie: a, body: brief }))).json();
    // 11 attempts from one IP: all 404, none reach the limiter (which would answer 429).
    for (let i = 0; i < 11; i++) {
      const res = await generatePOST(req("POST", `/api/projects/${id}/generate`, { cookie: b, ip: "198.51.100.1" }), idCtx(id));
      expect(res.status).toBe(404);
    }
    // The same IP still has its full allowance for its own project.
    const mine = (await (await projectsPOST(req("POST", "/api/projects", { cookie: b, body: brief }))).json()).id;
    const ok = await generatePOST(req("POST", `/api/projects/${mine}/generate`, { cookie: b, ip: "198.51.100.1" }), idCtx(mine));
    expect(ok.status).toBe(503);
  });
});

describe("signed cookie helper", () => {
  it("is what the routes accept", async () => {
    const id = crypto.randomUUID();
    const res = await projectsGET(req("GET", "/api/projects", { cookie: `${COOKIE_NAME}=${signWorkspaceId(id, SECRET)}` }));
    expect(res.status).toBe(200);
    expect((await res.json()).projects).toEqual([]);
  });

  it("coalesces parallel ensureSession calls into one request", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "Content-Type": "application/json" } }),
    );
    try {
      await Promise.all([ensureSession(), ensureSession(), ensureSession()]);
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
