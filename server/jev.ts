import { z } from "zod";

// Jev, TypeSafe AI's decision model: typed answers with probabilities, no text. https://docs.typesafe.ai/api/system-one
const ENDPOINT = "https://api.typesafe.ai/v1/systemone";
const MODEL = "jev-latest";

const responseSchema = z.object({
  answers: z.record(z.string(), z.object({ type: z.literal("noul"), noul: z.number().min(0).max(1) })),
});

export const jevConfigured = () => Boolean(process.env.TYPESAFE_API_KEY);

/**
 * Asks Jev every yes/no question about the same `state` in one request; Jev answers them in parallel.
 * Returns the probability of yes for each question, keyed like `questions`.
 */
export async function nouls(state: string, questions: Record<string, string>, timeoutMs = 4000): Promise<Record<string, number>> {
  const key = process.env.TYPESAFE_API_KEY;
  if (!key) throw new Error("TYPESAFE_API_KEY is not set");
  // Question names are kept server-side; plain indexes avoid any limit on what a name may contain.
  const ids = Object.keys(questions);
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      state,
      questions: Object.fromEntries(ids.map((id, i) => [`q${i}`, { type: "noul", instructions: questions[id] }])),
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`jev ${res.status}`);
  const { answers } = responseSchema.parse(await res.json());
  return Object.fromEntries(ids.map((id, i) => [id, answers[`q${i}`]?.noul ?? 0]));
}
