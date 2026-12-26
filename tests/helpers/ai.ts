import { vi } from "vitest";
import { AIError, type AIProvider, type ErrorKind } from "@/lib/ai/types";
import type { Brief, Directions, Provider } from "@/lib/schemas";

export const brief: Brief = {
  type: "music",
  title: "Night Drive",
  synopsis: "An invented synth song about driving home after a long night shift.",
  language: "English",
};

export function directions(tag = "A"): Directions {
  const d = (kind: "emotional" | "cinematic" | "curiosity") => ({
    kind,
    titles: [`${tag} ${kind} one`, `${tag} ${kind} two`, `${tag} ${kind} three`],
    description: `${tag} ${kind} description.`,
    hashtags: ["#one", "#two", "#three", "#four", "#five"].map((h) => `${h}${tag}`),
  });
  return { directions: [d("emotional"), d("cinematic"), d("curiosity")] };
}

export function provider(name: Provider, impl: () => Promise<unknown>) {
  const generateJson = vi.fn(impl);
  const p: AIProvider = { name, model: `${name}-test`, generateJson };
  return { p, generateJson };
}

export const returns = (value: unknown) => provider("gemini", async () => value);
export const failsWith = (kind: ErrorKind) =>
  provider("gemini", () => Promise.reject(new AIError(kind, kind)));
