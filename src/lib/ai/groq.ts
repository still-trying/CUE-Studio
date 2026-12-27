import Groq from "groq-sdk";
import { LIMITS } from "@/lib/limits";
import { AIError, classifyStatus, type AIProvider, type Prompt } from "./types";

export class GroqProvider implements AIProvider {
  readonly name = "groq" as const;
  private readonly client: Groq | null;

  constructor(
    apiKey: string | undefined,
    readonly model: string,
  ) {
    const key = apiKey?.trim();
    this.client = key ? new Groq({ apiKey: key, maxRetries: 0 }) : null;
  }

  async generateJson(p: Prompt, jsonSchema: object, signal: AbortSignal): Promise<unknown> {
    if (!this.client) throw new AIError("auth", "GROQ_API_KEY is not set");
    try {
      const res = await this.client.chat.completions.create(
        {
          model: this.model,
          messages: [
            { role: "system", content: p.system },
            { role: "user", content: p.user },
          ],
          temperature: 0.8,
          max_completion_tokens: LIMITS.aiMaxOutputTokensDirections,
          response_format: {
            type: "json_schema",
            json_schema: { name: "release_kit", strict: true, schema: jsonSchema as Record<string, unknown> },
          },
        },
        { signal },
      );
      const text = res.choices[0]?.message?.content;
      if (!text) throw new AIError("invalid_output", "Groq returned no text");
      try {
        return JSON.parse(text);
      } catch {
        throw new AIError("invalid_output", "Groq returned text that is not JSON");
      }
    } catch (err) {
      if (err instanceof AIError) throw err;
      if (signal.aborted) throw new AIError("timeout", "Groq request aborted");
      if (err instanceof Groq.APIError) {
        // Status is undefined for connection failures; those count as unavailable.
        throw new AIError(classifyStatus(err.status, err.message), `Groq HTTP ${err.status ?? "connection"}`);
      }
      throw new AIError("unavailable", "Groq request failed");
    }
  }
}
