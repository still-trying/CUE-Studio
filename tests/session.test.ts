import { describe, expect, it } from "vitest";
import {
  COOKIE_NAME,
  readWorkspaceId,
  requireWorkspace,
  signWorkspaceId,
  verifyCookieValue,
} from "@/lib/session";
import { AppError } from "@/lib/errors";

const secret = "test-secret-test-secret-test-secret-1234";
const id = "3f2b8c1e-5d4a-4b6f-9a7e-1c2d3e4f5a6b";

const reqWith = (cookie?: string) =>
  new Request("http://localhost/api/x", { headers: cookie ? { cookie } : {} });

describe("signed workspace cookie", () => {
  it("round-trips a workspace id", () => {
    expect(verifyCookieValue(signWorkspaceId(id, secret), secret)).toBe(id);
  });

  it("rejects a tampered workspace id", () => {
    const [, sig] = signWorkspaceId(id, secret).split(".");
    const other = "00000000-0000-4000-8000-000000000000";
    expect(verifyCookieValue(`${other}.${sig}`, secret)).toBeNull();
  });

  it("rejects a tampered signature", () => {
    const v = signWorkspaceId(id, secret);
    const bad = v.slice(0, -2) + (v.endsWith("aa") ? "bb" : "aa");
    expect(verifyCookieValue(bad, secret)).toBeNull();
  });

  it("rejects a cookie signed with a different secret", () => {
    expect(verifyCookieValue(signWorkspaceId(id, "another-secret-another-secret-12345"), secret)).toBeNull();
  });

  it.each(["", "garbage", "a.b.c", `${id}.`, `.sig`])("rejects malformed value %j", (v) => {
    expect(verifyCookieValue(v, secret)).toBeNull();
  });

  it("rejects a signed value that is not a UUID", () => {
    expect(verifyCookieValue(signWorkspaceId("not-a-uuid", secret), secret)).toBeNull();
  });
});

describe("requireWorkspace", () => {
  it("returns the id from a valid cookie among others", async () => {
    process.env.COOKIE_SECRET = secret;
    const cookie = `theme=dark; ${COOKIE_NAME}=${signWorkspaceId(id, secret)}; other=1`;
    await expect(requireWorkspace(reqWith(cookie))).resolves.toBe(id);
  });

  it("throws VALIDATION when the cookie is missing", async () => {
    process.env.COOKIE_SECRET = secret;
    const err = await requireWorkspace(reqWith()).catch((e) => e);
    expect(err).toBeInstanceOf(AppError);
    expect(err.code).toBe("VALIDATION");
  });

  it("throws when the cookie is tampered", async () => {
    process.env.COOKIE_SECRET = secret;
    const bad = `${COOKIE_NAME}=${id}.AAAA`;
    await expect(requireWorkspace(reqWith(bad))).rejects.toBeInstanceOf(AppError);
    expect(readWorkspaceId(reqWith(bad))).toBeNull();
  });

  it("refuses to run with a missing or short secret", async () => {
    process.env.COOKIE_SECRET = "short";
    await expect(requireWorkspace(reqWith(`${COOKIE_NAME}=x.y`))).rejects.toThrow(/COOKIE_SECRET/);
  });
});
