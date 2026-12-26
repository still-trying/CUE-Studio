import { getProviders, runWithFallback } from "@/lib/ai/manager";
import { buildPrompt, buildSectionPrompt, directionsJsonSchema, sectionJsonSchemas } from "@/lib/ai/prompt";
import type { AIProvider } from "@/lib/ai/types";
import type { DirectionDTO } from "@/lib/api-types";
import {
  applyRegeneration,
  getProfile,
  requireOwnedDirection,
  requireProject,
  saveGeneration,
} from "@/lib/db/queries";
import type { ZodType } from "zod";
import { directionsSchema, sectionOutputSchemas, type Section, type SectionOutput } from "@/lib/schemas";

/**
 * Generates three directions for a project. Nothing is written unless the AI
 * call succeeds, so a failure leaves the earlier generation current.
 */
export async function generateForProject(
  workspaceId: string,
  projectId: string,
  providers: AIProvider[] = getProviders(),
): Promise<{ generationId: string }> {
  const project = await requireProject(workspaceId, projectId);
  const profile = await getProfile(workspaceId);
  const prompt = buildPrompt(project.brief, { studioName: profile.studioName, tone: profile.defaultTone });
  const result = await runWithFallback(providers, prompt, directionsSchema, directionsJsonSchema);
  const generationId = await saveGeneration(workspaceId, projectId, {
    provider: result.provider,
    model: result.model,
    brief: project.brief,
    data: result.data,
  });
  return { generationId };
}

function currentText(d: DirectionDTO | Awaited<ReturnType<typeof requireOwnedDirection>>["direction"], section: Section) {
  if (section === "titles") return d.titles.join("\n");
  if (section === "description") return d.description;
  return d.hashtags.join(" ");
}

/** Rewrites one section of one direction; other sections are untouched. */
export async function regenerateSection(
  workspaceId: string,
  directionId: string,
  section: Section,
  providers: AIProvider[] = getProviders(),
): Promise<DirectionDTO> {
  const { direction, project } = await requireOwnedDirection(workspaceId, directionId);
  const profile = await getProfile(workspaceId);
  const prompt = buildSectionPrompt(
    project.brief,
    { studioName: profile.studioName, tone: profile.defaultTone },
    direction.kind,
    section,
    currentText(direction, section),
  );
  const schema: ZodType<SectionOutput> = sectionOutputSchemas[section];
  const { data } = await runWithFallback(providers, prompt, schema, sectionJsonSchemas[section]);
  return applyRegeneration(workspaceId, directionId, section, data);
}
