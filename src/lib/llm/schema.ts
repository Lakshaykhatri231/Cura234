// What a model is allowed to hand back. Lenient on shape, strict later in structure.ts.
import { z } from "zod";

const src = z.array(z.string()).default([]);
const text = z.object({ text: z.string(), source: src });

export const RawNoteSchema = z.object({
  language: z.enum(["en", "hi", "mixed"]).default("mixed"),
  chiefComplaint: z.array(text).default([]),
  symptoms: z
    .array(
      z.object({
        name: z.string(),
        duration: z.string().nullish(),
        severity: z.string().nullish(),
        negated: z.boolean().default(false),
        was: z.string().nullish(),
        source: src,
      }),
    )
    .default([]),
  history: z.array(text).default([]),
  examination: z.array(text).default([]),
  vitals: z.array(z.object({ kind: z.string(), value: z.string(), unit: z.string().default(""), source: src })).default([]),
  diagnosisAsStated: z.array(text).default([]),
  investigations: z.array(z.object({ test: z.string(), source: src })).default([]),
  medications: z
    .array(
      z.object({
        brand: z.string(),
        strength: z.string().nullish(),
        frequency: z.string().nullish(),
        duration: z.string().nullish(),
        timing: z.string().nullish(),
        source: src,
        pendingChange: z
          .object({ field: z.enum(["strength", "frequency", "duration"]), to: z.string(), source: src })
          .nullish(),
      }),
    )
    .default([]),
  advice: z.array(text).default([]),
  followUp: z
    .object({ interval: z.string().nullish(), date: z.string().nullish(), condition: z.string().nullish(), source: src })
    .nullish(),
  unclear: z.array(z.object({ text: z.string(), reason: z.string().default(""), source: src })).default([]),
  excludedLines: z.array(z.string()).default([]),
});

export type RawNote = z.infer<typeof RawNoteSchema>;
