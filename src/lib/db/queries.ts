import { and, desc, eq, ilike, inArray, sql } from "drizzle-orm";
import type { ProfileDTO, DirectionDTO, ProjectDTO, ProjectListItemDTO, ProjectViewDTO, SavedItemDTO } from "@/lib/api-types";
import { AppError } from "@/lib/errors";
import { LIMITS } from "@/lib/limits";
import type {
  Brief,
  DirectionKind,
  DirectionPatch,
  Directions,
  Profile,
  ProjectStatus,
  ProjectType,
  Provider,
  SavedCreate,
  SavedType,
  Section,
} from "@/lib/schemas";
import { getDb } from "./client";
import {
  directions,
  generations,
  projects,
  rateLimits,
  savedItems,
  sectionRevisions,
  studioProfiles,
  workspaces,
} from "./schema";

/*
 * Ownership rule: `generations`, `directions` and `section_revisions` have no
 * workspace_id. They are only reachable by joining to `projects` and filtering
 * on its workspace_id. Never query them by id alone.
 */

const KIND_ORDER: DirectionKind[] = ["emotional", "cinematic", "curiosity"];
const iso = (d: Date) => d.toISOString();

const notFound = (what = "Not found.") => new AppError("NOT_FOUND", what);

// --- Workspace and rate limits ---------------------------------------------

/** Creates the workspace row if it is missing. Safe to call repeatedly. */
export async function ensureWorkspace(id: string): Promise<void> {
  await getDb().insert(workspaces).values({ id }).onConflictDoNothing();
}

/** Atomically adds one to the counter for (key, window) and returns the new count. */
export async function incrementRateLimit(key: string, windowStart: Date): Promise<number> {
  const [row] = await getDb()
    .insert(rateLimits)
    .values({ key, windowStart, count: 1 })
    .onConflictDoUpdate({
      target: [rateLimits.key, rateLimits.windowStart],
      set: { count: sql`${rateLimits.count} + 1` },
    })
    .returning({ count: rateLimits.count });
  return row.count;
}

// --- Profile ---------------------------------------------------------------

const DEFAULT_PROFILE: ProfileDTO = {
  studioName: "",
  defaultLanguage: "English",
  defaultTone: "",
  links: [],
  hashtags: [],
};

export async function getProfile(workspaceId: string): Promise<ProfileDTO> {
  const [row] = await getDb().select().from(studioProfiles).where(eq(studioProfiles.workspaceId, workspaceId));
  if (!row) return { ...DEFAULT_PROFILE };
  return {
    studioName: row.studioName,
    defaultLanguage: row.defaultLanguage,
    defaultTone: row.defaultTone,
    links: row.links,
    hashtags: row.hashtags,
  };
}

export async function saveProfile(workspaceId: string, p: Profile): Promise<ProfileDTO> {
  const values = {
    studioName: p.studioName,
    defaultLanguage: p.defaultLanguage,
    defaultTone: p.defaultTone,
    links: p.links,
    hashtags: p.hashtags,
    updatedAt: new Date(),
  };
  await getDb()
    .insert(studioProfiles)
    .values({ workspaceId, ...values })
    .onConflictDoUpdate({ target: studioProfiles.workspaceId, set: values });
  return getProfile(workspaceId);
}

// --- Projects --------------------------------------------------------------

function toProjectDTO(r: typeof projects.$inferSelect): ProjectDTO {
  return {
    id: r.id,
    type: r.type,
    title: r.title,
    status: r.status,
    brief: r.brief,
    createdAt: iso(r.createdAt),
    updatedAt: iso(r.updatedAt),
  };
}

/** Escapes LIKE wildcards so a search for "100%" matches literally. */
function likePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, "\\$&")}%`;
}

export async function listProjects(
  workspaceId: string,
  filter: { q?: string; type?: ProjectType; status?: ProjectStatus; limit?: number } = {},
): Promise<ProjectListItemDTO[]> {
  const conditions = [eq(projects.workspaceId, workspaceId)];
  if (filter.q) conditions.push(ilike(projects.title, likePattern(filter.q)));
  if (filter.type) conditions.push(eq(projects.type, filter.type));
  if (filter.status) conditions.push(eq(projects.status, filter.status));
  const rows = await getDb()
    .select()
    .from(projects)
    .where(and(...conditions))
    .orderBy(desc(projects.updatedAt), desc(projects.id))
    .limit(filter.limit ?? LIMITS.listDefaultLimit);
  return rows.map(({ id, type, title, status, createdAt, updatedAt }) => ({
    id,
    type,
    title,
    status,
    createdAt: iso(createdAt),
    updatedAt: iso(updatedAt),
  }));
}

export async function createProject(workspaceId: string, brief: Brief): Promise<string> {
  const [row] = await getDb()
    .insert(projects)
    .values({ workspaceId, type: brief.type, title: brief.title, brief })
    .returning({ id: projects.id });
  return row.id;
}

/** The project row, or NOT_FOUND if it does not exist or belongs to another workspace. */
export async function requireProject(workspaceId: string, projectId: string) {
  const [row] = await getDb()
    .select()
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.workspaceId, workspaceId)));
  if (!row) throw notFound("Project not found.");
  return row;
}

export async function updateProject(
  workspaceId: string,
  projectId: string,
  update: { brief?: Brief; status?: ProjectStatus },
): Promise<ProjectDTO> {
  const set: Partial<typeof projects.$inferInsert> = { updatedAt: new Date() };
  if (update.status) set.status = update.status;
  if (update.brief) {
    set.brief = update.brief;
    set.title = update.brief.title;
    set.type = update.brief.type;
  }
  const [row] = await getDb()
    .update(projects)
    .set(set)
    .where(and(eq(projects.id, projectId), eq(projects.workspaceId, workspaceId)))
    .returning();
  if (!row) throw notFound("Project not found.");
  return toProjectDTO(row);
}

/** Saved items survive: their project_id is set to null by the foreign key. */
export async function deleteProject(workspaceId: string, projectId: string): Promise<void> {
  const rows = await getDb()
    .delete(projects)
    .where(and(eq(projects.id, projectId), eq(projects.workspaceId, workspaceId)))
    .returning({ id: projects.id });
  if (rows.length === 0) throw notFound("Project not found.");
}

// --- Generations and directions -------------------------------------------

function toDirectionDTO(
  r: typeof directions.$inferSelect,
  undoable: Set<Section>,
): DirectionDTO {
  return {
    id: r.id,
    kind: r.kind,
    titles: r.titles,
    selectedTitle: r.selectedTitle,
    description: r.description,
    hashtags: r.hashtags,
    updatedAt: iso(r.updatedAt),
    canUndo: {
      titles: undoable.has("titles"),
      description: undoable.has("description"),
      hashtags: undoable.has("hashtags"),
    },
  };
}

/** Everything the results page needs, for the newest generation. */
export async function getProjectView(workspaceId: string, projectId: string): Promise<ProjectViewDTO> {
  const db = getDb();
  const project = await requireProject(workspaceId, projectId);
  const profile = await getProfile(workspaceId);

  const [gen] = await db
    .select()
    .from(generations)
    .where(eq(generations.projectId, project.id))
    .orderBy(desc(generations.createdAt), desc(generations.id))
    .limit(1);
  if (!gen) return { project: toProjectDTO(project), generation: null, profile };

  const dirs = await db.select().from(directions).where(eq(directions.generationId, gen.id));
  const revs = dirs.length
    ? await db
        .selectDistinct({ directionId: sectionRevisions.directionId, section: sectionRevisions.section })
        .from(sectionRevisions)
        .where(inArray(sectionRevisions.directionId, dirs.map((d) => d.id)))
    : [];
  const undoable = new Map<string, Set<Section>>();
  for (const r of revs) {
    const set = undoable.get(r.directionId) ?? new Set<Section>();
    set.add(r.section);
    undoable.set(r.directionId, set);
  }
  dirs.sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));

  return {
    project: toProjectDTO(project),
    profile,
    generation: {
      id: gen.id,
      provider: gen.provider,
      model: gen.model,
      createdAt: iso(gen.createdAt),
      directions: dirs.map((d) => toDirectionDTO(d, undoable.get(d.id) ?? new Set())),
    },
  };
}

/** One transaction: the generation and its three directions, or nothing. */
export async function saveGeneration(
  workspaceId: string,
  projectId: string,
  result: { provider: Provider; model: string; brief: Brief; data: Directions },
): Promise<string> {
  return getDb().transaction(async (tx) => {
    const [owned] = await tx
      .select({ id: projects.id })
      .from(projects)
      .where(and(eq(projects.id, projectId), eq(projects.workspaceId, workspaceId)));
    if (!owned) throw notFound("Project not found.");

    const [gen] = await tx
      .insert(generations)
      .values({
        projectId,
        provider: result.provider,
        model: result.model,
        briefSnapshot: result.brief,
      })
      .returning({ id: generations.id });
    await tx.insert(directions).values(
      result.data.directions.map((d) => ({
        generationId: gen.id,
        kind: d.kind,
        titles: d.titles,
        description: d.description,
        hashtags: d.hashtags,
      })),
    );
    await tx.update(projects).set({ updatedAt: new Date() }).where(eq(projects.id, projectId));
    return gen.id;
  });
}

/** A direction plus its project, only if the project is in this workspace and this is its newest generation. */
export async function requireOwnedDirection(workspaceId: string, directionId: string) {
  const [row] = await getDb()
    .select({ direction: directions, project: projects })
    .from(directions)
    .innerJoin(generations, eq(directions.generationId, generations.id))
    .innerJoin(projects, eq(generations.projectId, projects.id))
    .where(and(eq(directions.id, directionId), eq(projects.workspaceId, workspaceId)));
  if (!row) throw notFound("Not found.");
  const [latest] = await getDb()
    .select({ id: generations.id })
    .from(generations)
    .where(eq(generations.projectId, row.project.id))
    .orderBy(desc(generations.createdAt), desc(generations.id))
    .limit(1);
  if (!latest || latest.id !== row.direction.generationId) throw notFound("Not found.");
  return row;
}

/** Saves only the fields that were sent, so other fields keep any newer edits. */
export async function patchDirection(
  workspaceId: string,
  directionId: string,
  patch: DirectionPatch,
): Promise<DirectionDTO> {
  const { project } = await requireOwnedDirection(workspaceId, directionId);
  const set: Partial<typeof directions.$inferInsert> = { updatedAt: new Date() };
  if (patch.titles) set.titles = patch.titles;
  if (patch.selectedTitle !== undefined) set.selectedTitle = patch.selectedTitle;
  if (patch.description !== undefined) set.description = patch.description;
  if (patch.hashtags) set.hashtags = patch.hashtags;
  return getDb().transaction(async (tx) => {
    const [updated] = await tx
      .update(directions)
      .set(set)
      .where(eq(directions.id, directionId))
      .returning();
    if (!updated) throw notFound();
    await tx.update(projects).set({ updatedAt: new Date() }).where(eq(projects.id, project.id));
    const revs = await tx
      .selectDistinct({ section: sectionRevisions.section })
      .from(sectionRevisions)
      .where(eq(sectionRevisions.directionId, directionId));
    return toDirectionDTO(updated, new Set(revs.map((r) => r.section)));
  });
}

/** The value of one section, in the shape stored in `section_revisions.previous`. */
type SectionValue =
  | { titles: string[]; selectedTitle: number }
  | { description: string }
  | { hashtags: string[] };

function readSection(d: typeof directions.$inferSelect, section: Section): SectionValue {
  if (section === "titles") return { titles: d.titles, selectedTitle: d.selectedTitle };
  if (section === "description") return { description: d.description };
  return { hashtags: d.hashtags };
}

function sectionColumns(section: Section, value: SectionValue): Partial<typeof directions.$inferInsert> {
  if (section === "titles") {
    const v = value as { titles: string[]; selectedTitle: number };
    return { titles: v.titles, selectedTitle: v.selectedTitle };
  }
  if (section === "description") return { description: (value as { description: string }).description };
  return { hashtags: (value as { hashtags: string[] }).hashtags };
}

/**
 * Replaces one section with regenerated content. In one transaction: the
 * current version is stored as a revision, then only that section's columns
 * change, so edits to other sections are never overwritten.
 */
export async function applyRegeneration(
  workspaceId: string,
  directionId: string,
  section: Section,
  next: { titles: string[] } | { description: string } | { hashtags: string[] },
): Promise<DirectionDTO> {
  const { project } = await requireOwnedDirection(workspaceId, directionId);
  return getDb().transaction(async (tx) => {
    // Lock the row so the stored "previous" matches what we then overwrite.
    const [current] = await tx
      .select()
      .from(directions)
      .where(eq(directions.id, directionId))
      .for("update");
    if (!current) throw notFound();
    const now = new Date();
    await tx.insert(sectionRevisions).values({
      directionId,
      section,
      previous: readSection(current, section),
    });
    const oldRevs = await tx
      .select({ id: sectionRevisions.id })
      .from(sectionRevisions)
      .where(and(eq(sectionRevisions.directionId, directionId), eq(sectionRevisions.section, section)))
      .orderBy(desc(sectionRevisions.createdAt), desc(sectionRevisions.id))
      .offset(LIMITS.sectionRevisionsKeep);
    if (oldRevs.length > 0) {
      await tx.delete(sectionRevisions).where(inArray(sectionRevisions.id, oldRevs.map((r) => r.id)));
    }
    const value: SectionValue =
      "titles" in next ? { titles: next.titles, selectedTitle: 0 } : (next as SectionValue);
    const [updated] = await tx
      .update(directions)
      .set({ ...sectionColumns(section, value), updatedAt: now })
      .where(eq(directions.id, directionId))
      .returning();
    if (!updated) throw notFound();
    await tx.update(projects).set({ updatedAt: now }).where(eq(projects.id, project.id));
    const revs = await tx
      .selectDistinct({ section: sectionRevisions.section })
      .from(sectionRevisions)
      .where(eq(sectionRevisions.directionId, directionId));
    return toDirectionDTO(updated, new Set(revs.map((r) => r.section)));
  });
}

/** Restores the newest revision for this section, then deletes that revision. */
export async function undoSection(
  workspaceId: string,
  directionId: string,
  section: Section,
): Promise<DirectionDTO> {
  const { project } = await requireOwnedDirection(workspaceId, directionId);
  return getDb().transaction(async (tx) => {
    const [locked] = await tx
      .select({ id: directions.id })
      .from(directions)
      .where(eq(directions.id, directionId))
      .for("update");
    if (!locked) throw notFound();
    const [rev] = await tx
      .select()
      .from(sectionRevisions)
      .where(and(eq(sectionRevisions.directionId, directionId), eq(sectionRevisions.section, section)))
      .orderBy(desc(sectionRevisions.createdAt), desc(sectionRevisions.id))
      .limit(1);
    if (!rev) throw notFound("Nothing to undo.");
    const now = new Date();
    const [updated] = await tx
      .update(directions)
      .set({ ...sectionColumns(section, rev.previous as SectionValue), updatedAt: now })
      .where(eq(directions.id, directionId))
      .returning();
    if (!updated) throw notFound();
    await tx.delete(sectionRevisions).where(eq(sectionRevisions.id, rev.id));
    await tx.update(projects).set({ updatedAt: now }).where(eq(projects.id, project.id));
    const revs = await tx
      .selectDistinct({ section: sectionRevisions.section })
      .from(sectionRevisions)
      .where(eq(sectionRevisions.directionId, directionId));
    return toDirectionDTO(updated, new Set(revs.map((r) => r.section)));
  });
}

// --- Saved items ------------------------------------------------------------

function toSavedDTO(r: typeof savedItems.$inferSelect): SavedItemDTO {
  return { id: r.id, type: r.type, content: r.content, projectId: r.projectId, createdAt: iso(r.createdAt) };
}

export async function listSaved(
  workspaceId: string,
  type?: SavedType,
  limit?: number,
): Promise<SavedItemDTO[]> {
  const conditions = [eq(savedItems.workspaceId, workspaceId)];
  if (type) conditions.push(eq(savedItems.type, type));
  const rows = await getDb()
    .select()
    .from(savedItems)
    .where(and(...conditions))
    .orderBy(desc(savedItems.createdAt), desc(savedItems.id))
    .limit(limit ?? LIMITS.listDefaultLimit);
  return rows.map(toSavedDTO);
}

export async function createSaved(workspaceId: string, input: SavedCreate): Promise<SavedItemDTO> {
  // A project id from another workspace must not be linkable.
  if (input.projectId) await requireProject(workspaceId, input.projectId);
  const [row] = await getDb()
    .insert(savedItems)
    .values({
      workspaceId,
      projectId: input.projectId ?? null,
      type: input.type,
      content: input.content,
    })
    .returning();
  return toSavedDTO(row);
}

export async function deleteSaved(workspaceId: string, id: string): Promise<void> {
  const rows = await getDb()
    .delete(savedItems)
    .where(and(eq(savedItems.id, id), eq(savedItems.workspaceId, workspaceId)))
    .returning({ id: savedItems.id });
  if (rows.length === 0) throw notFound();
}
