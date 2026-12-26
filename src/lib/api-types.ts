import type {
  Brief,
  DirectionKind,
  Link,
  Profile,
  Provider,
  ProjectStatus,
  ProjectType,
  SavedType,
  Section,
} from "./schemas";

/** Shapes returned by the API. Safe to import from client code. */

export interface DirectionDTO {
  id: string;
  kind: DirectionKind;
  titles: string[];
  selectedTitle: number;
  description: string;
  hashtags: string[];
  updatedAt: string;
  /** True when a regeneration of that section can be undone. */
  canUndo: Record<Section, boolean>;
}

export interface ProjectDTO {
  id: string;
  type: ProjectType;
  title: string;
  status: ProjectStatus;
  brief: Brief;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileDTO {
  studioName: string;
  defaultLanguage: string;
  defaultTone: string;
  links: Link[];
  hashtags: string[];
}

export interface GenerationDTO {
  id: string;
  provider: Provider;
  model: string;
  createdAt: string;
  directions: DirectionDTO[];
}

export interface ProjectViewDTO {
  project: ProjectDTO;
  generation: GenerationDTO | null;
  profile: ProfileDTO;
}

export interface ProjectListItemDTO {
  id: string;
  type: ProjectType;
  title: string;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SavedItemDTO {
  id: string;
  type: SavedType;
  content: unknown;
  /** Set only while the source project still exists. */
  projectId: string | null;
  createdAt: string;
}

export type { Profile };
