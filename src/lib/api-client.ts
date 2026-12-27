import type { DirectionDTO, ProjectViewDTO, SavedItemDTO, ProfileDTO, ProjectListItemDTO } from "./api-types";
import type { Brief, DirectionPatch, Profile, ProjectStatus, ProjectType, SavedCreate, SavedType, Section } from "./schemas";

/** Browser-side helpers. The browser only talks to our own route handlers. */

export type ClientErrorCode =
  | "VALIDATION"
  | "NOT_FOUND"
  | "RATE_LIMITED"
  | "AI_UNAVAILABLE"
  | "INTERNAL"
  | "OFFLINE";

export class ClientError extends Error {
  constructor(
    readonly code: ClientErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ClientError";
  }
}

/** Short, plain messages from FLOWS.md section 9. */
const MESSAGES: Record<ClientErrorCode, string> = {
  VALIDATION: "Check the brief and try again.",
  NOT_FOUND: "Project not found.",
  RATE_LIMITED: "Too many requests. Try again in a few minutes.",
  AI_UNAVAILABLE: "Both AI services are busy. Your brief is saved.",
  INTERNAL: "Something went wrong. Try again.",
  OFFLINE: "You are offline. Your brief is still here.",
};

export function messageFor(err: unknown): string {
  return err instanceof ClientError ? err.message || MESSAGES[err.code] : MESSAGES.INTERNAL;
}

type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

async function call<T>(url: string, body?: unknown, method: Method = "POST"): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      // Lets an edit finish even if the tab is closing.
      keepalive: method === "PATCH",
    });
  } catch {
    throw new ClientError("OFFLINE", MESSAGES.OFFLINE);
  }
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as {
      error?: { code?: ClientErrorCode; message?: string };
    } | null;
    const code = data?.error?.code && data.error.code in MESSAGES ? data.error.code : "INTERNAL";
    const serverMessage = typeof data?.error?.message === "string" ? data.error.message.trim() : "";
    throw new ClientError(code, serverMessage || MESSAGES[code]);
  }
  return (await res.json()) as T;
}

/** Makes sure the workspace cookie exists. Shares one in-flight call so parallel mounts don't mint multiple workspaces. */
let sessionInFlight: Promise<void> | null = null;
export function ensureSession(): Promise<void> {
  sessionInFlight ??= call<void>("/api/session").finally(() => {
    sessionInFlight = null;
  });
  return sessionInFlight;
}

/** POST /api/projects returns `{ id }`. */
export async function createProject(brief: Brief): Promise<string> {
  const { id } = await call<{ id: string }>("/api/projects", brief);
  return id;
}

export function generateDirections(projectId: string): Promise<void> {
  return call(`/api/projects/${encodeURIComponent(projectId)}/generate`);
}

export function getProject(id: string): Promise<ProjectViewDTO> {
  return call(`/api/projects/${encodeURIComponent(id)}`, undefined, "GET");
}

export async function updateProject(
  id: string,
  update: { brief?: Brief; status?: ProjectStatus },
): Promise<void> {
  await call(`/api/projects/${encodeURIComponent(id)}`, update, "PATCH");
}

export async function deleteProject(id: string): Promise<void> {
  await call(`/api/projects/${encodeURIComponent(id)}`, undefined, "DELETE");
}

export async function listProjects(filter: { q?: string; type?: ProjectType | ""; status?: ProjectStatus | "" }): Promise<ProjectListItemDTO[]> {
  const params = new URLSearchParams();
  if (filter.q) params.set("q", filter.q);
  if (filter.type) params.set("type", filter.type);
  if (filter.status) params.set("status", filter.status);
  const qs = params.toString();
  const { projects } = await call<{ projects: ProjectListItemDTO[] }>(`/api/projects${qs ? `?${qs}` : ""}`, undefined, "GET");
  return projects;
}

export async function patchDirection(id: string, patch: DirectionPatch): Promise<DirectionDTO> {
  const { direction } = await call<{ direction: DirectionDTO }>(`/api/directions/${encodeURIComponent(id)}`, patch, "PATCH");
  return direction;
}

export async function regenerateSection(id: string, section: Section): Promise<DirectionDTO> {
  const { direction } = await call<{ direction: DirectionDTO }>(`/api/directions/${encodeURIComponent(id)}/regenerate`, { section });
  return direction;
}

export async function undoSection(id: string, section: Section): Promise<DirectionDTO> {
  const { direction } = await call<{ direction: DirectionDTO }>(`/api/directions/${encodeURIComponent(id)}/undo`, { section });
  return direction;
}

export async function saveItem(input: SavedCreate): Promise<SavedItemDTO> {
  const { item } = await call<{ item: SavedItemDTO }>("/api/saved", input);
  return item;
}

export async function listSaved(type?: SavedType): Promise<SavedItemDTO[]> {
  const params = new URLSearchParams();
  if (type) params.set("type", type);
  const qs = params.toString();
  const { items } = await call<{ items: SavedItemDTO[] }>(`/api/saved${qs ? `?${qs}` : ""}`, undefined, "GET");
  return items;
}

export async function removeSaved(id: string): Promise<void> {
  await call(`/api/saved/${encodeURIComponent(id)}`, undefined, "DELETE");
}

export async function getProfile(): Promise<ProfileDTO> {
  const { profile } = await call<{ profile: ProfileDTO }>("/api/profile", undefined, "GET");
  return profile;
}

export async function putProfile(profile: Profile): Promise<ProfileDTO> {
  const res = await call<{ profile: ProfileDTO }>("/api/profile", profile, "PUT");
  return res.profile;
}
