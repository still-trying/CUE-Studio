import { sql } from "drizzle-orm";
import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import type { Brief, Link } from "@/lib/schemas";

// Enums (schema.md)
export const projectType = pgEnum("project_type", ["music", "film"]);
export const projectStatus = pgEnum("project_status", ["draft", "ready"]);
export const directionKind = pgEnum("direction_kind", ["emotional", "cinematic", "curiosity"]);
export const sectionEnum = pgEnum("section", ["titles", "description", "hashtags"]);
export const providerEnum = pgEnum("provider", ["gemini", "groq"]);
export const savedType = pgEnum("saved_type", ["title", "description", "hashtags", "direction"]);

const id = () => uuid("id").primaryKey().default(sql`gen_random_uuid()`);
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const workspaces = pgTable("workspaces", {
  id: id(),
  createdAt: createdAt(),
});

export const studioProfiles = pgTable("studio_profiles", {
  workspaceId: uuid("workspace_id")
    .primaryKey()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  studioName: text("studio_name").notNull().default(""),
  defaultLanguage: text("default_language").notNull().default("English"),
  defaultTone: text("default_tone").notNull().default(""),
  links: jsonb("links").$type<Link[]>().notNull().default([]),
  hashtags: jsonb("hashtags").$type<string[]>().notNull().default([]),
  updatedAt: updatedAt(),
});

export const projects = pgTable(
  "projects",
  {
    id: id(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    type: projectType("type").notNull(),
    title: text("title").notNull(),
    brief: jsonb("brief").$type<Brief>().notNull(),
    status: projectStatus("status").notNull().default("draft"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("projects_workspace_updated_idx").on(t.workspaceId, t.updatedAt.desc())],
);

export const generations = pgTable(
  "generations",
  {
    id: id(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    provider: providerEnum("provider").notNull(),
    model: text("model").notNull(),
    briefSnapshot: jsonb("brief_snapshot").$type<Brief>().notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("generations_project_created_idx").on(t.projectId, t.createdAt.desc())],
);

export const directions = pgTable(
  "directions",
  {
    id: id(),
    generationId: uuid("generation_id")
      .notNull()
      .references(() => generations.id, { onDelete: "cascade" }),
    kind: directionKind("kind").notNull(),
    titles: jsonb("titles").$type<string[]>().notNull(),
    selectedTitle: integer("selected_title").notNull().default(0),
    description: text("description").notNull(),
    hashtags: jsonb("hashtags").$type<string[]>().notNull(),
    updatedAt: updatedAt(),
  },
  (t) => [unique("directions_generation_kind_uq").on(t.generationId, t.kind)],
);

export const sectionRevisions = pgTable("section_revisions", {
  id: id(),
  directionId: uuid("direction_id")
    .notNull()
    .references(() => directions.id, { onDelete: "cascade" }),
  section: sectionEnum("section").notNull(),
  previous: jsonb("previous").$type<unknown>().notNull(),
  createdAt: createdAt(),
});

export const savedItems = pgTable("saved_items", {
  id: id(),
  workspaceId: uuid("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  // Saved items survive project deletion.
  projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
  type: savedType("type").notNull(),
  content: jsonb("content").$type<unknown>().notNull(),
  createdAt: createdAt(),
});

export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull(),
  },
  (t) => [primaryKey({ columns: [t.key, t.windowStart] })],
);
