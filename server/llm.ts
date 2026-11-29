import OpenAI from "openai";
import type { z } from "zod";

const client = new OpenAI({
  apiKey: process.env.OPENROUTER_API_KEY ?? "missing",
  baseURL: "https://openrouter.ai/api/v1",
  defaultHeaders: { "X-Title": "lleida en joc" },
});

export const MODELS = {
  react: process.env.MODEL_REACT ?? "google/gemini-3.8-flash",
  generate: process.env.MODEL_GENERATE ?? "google/gemini-3.8-flash",
  report: process.env.MODEL_REPORT ?? "google/gemini-3.8-flash",
  chat: process.env.MODEL_CHAT ?? "google/gemini-3.8-flash",
};

// Gemini 3.8 Flash can't turn reasoning off; at its default effort a reaction took 9 to 46 s, at minimal about 6 s with the same Catalan.
const REASONING_EFFORT = process.env.REASONING_EFFORT ?? "minimal";

/** One structured call: JSON schema output, validated with zod, one retry on invalid output. */
export async function structured<T>(opts: {
  model: string;
  system: string;
  user: string;
  name: string;
  jsonSchema: object;
  schema: z.ZodType<T>;
  timeoutMs: number;
}): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await client.chat.completions.create(
        {
          model: opts.model,
          messages: [
            { role: "system", content: opts.system },
            { role: "user", content: opts.user },
          ],
          response_format: { type: "json_schema", json_schema: { name: opts.name, strict: true, schema: opts.jsonSchema as Record<string, unknown> } },
          max_tokens: 2500,
          // OpenRouter's field, not in the OpenAI SDK's types
          ...({ reasoning: { effort: REASONING_EFFORT } } as object),
        },
        { timeout: opts.timeoutMs },
      );
      const text = res.choices[0]?.message?.content ?? "";
      const json = JSON.parse(text.trim().replace(/^```(json)?/, "").replace(/```$/, ""));
      return opts.schema.parse(json);
    } catch (e) {
      lastError = e;
      if (e instanceof OpenAI.APIConnectionTimeoutError) break;
    }
  }
  throw lastError;
}
