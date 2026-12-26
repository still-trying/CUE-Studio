import { ApiError, GoogleGenAI } from "@google/genai";
import { AIError, classifyStatus, type AIProvider, type Prompt } from "./types";

export class GeminiProvider implements AIProvider {
  readonly name = "gemini" as const;
  private readonly client: GoogleGenAI | null;

  constructor(
    apiKey: string | undefined,
    readonly model: string,
  ) {
    this.client = apiKey ? new GoogleGenAI({ apiKey }) : null;
  }

  async generateJson(p: Prompt, jsonSchema: object, signal: AbortSignal): Promise<unknown> {
    if (!this.client) throw new AIError("auth", "APP_GEMINI_API_KEY is not set");
    try {
      const res = await this.client.models.generateContent({
        model: this.model,
        contents: p.user,
        config: {
          systemInstruction: p.system,
          responseMimeType: "application/json",
          responseJsonSchema: jsonSchema,
          temperature: 0.8,
          abortSignal: signal,
        },
      });
      const text = res.text;
      if (!text) throw new AIError("invalid_output", "Gemini returned no text");
      try {
        return JSON.parse(text);
      } catch {
        throw new AIError("invalid_output", "Gemini returned text that is not JSON");
      }
    } catch (err) {
      if (err instanceof AIError) throw err;
      if (signal.aborted) throw new AIError("timeout", "Gemini request aborted");
      if (err instanceof ApiError) throw new AIError(classifyStatus(err.status, err.message), `Gemini HTTP ${err.status}`);
      throw new AIError("unavailable", "Gemini request failed");
    }
  }
}
