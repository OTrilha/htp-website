import { z } from "zod";

import { LEVELS, UFS } from "./day1-schema";

/** One person approved for the hackathon. Extra fields are optional. */
export type HackathonApproved = {
  email: string;
  name: string;
  phone: string | null;
  city: string | null;
  state: string | null;
  education_level: string | null;
  institution: string | null;
  course: string | null;
  linkedin: string | null;
  locale: "pt" | "en";
  consent_privacy_version: string | null;
  consent_privacy_at: string | null;
  consent_sponsors: boolean;
  consent_sponsors_at: string | null;
};

const empty = (value: unknown) => (value === undefined || value === null || (typeof value === "string" && !value.trim()) ? null : value);

const optionalString = (max: number) =>
  z.preprocess(empty, z.string().trim().max(max).nullable());

const optionalTimestamp = z.preprocess(
  empty,
  z
    .string()
    .trim()
    .refine((v) => /^\d{4}-\d{2}-\d{2}T/.test(v) && /(?:Z|[+-]\d{2}:\d{2})$/.test(v) && !Number.isNaN(Date.parse(v)))
    .transform((v) => new Date(v).toISOString())
    .nullable(),
);

const personSchema = z
  .object({
    email: z.string().trim().max(254).pipe(z.email()).transform((v) => v.toLowerCase()),
    name: z.string().trim().min(1).max(120),
    phone: optionalString(30),
    city: optionalString(120),
    state: z.preprocess(
      (v) => (typeof v === "string" && v.trim() ? v.trim().toUpperCase() : empty(v)),
      z.enum(UFS).nullable(),
    ),
    education_level: z.preprocess(empty, z.enum(LEVELS).nullable()),
    institution: optionalString(120),
    course: optionalString(120),
    linkedin: optionalString(300),
    locale: z.preprocess((v) => empty(v) ?? "pt", z.enum(["pt", "en"])),
    consent_privacy_version: optionalString(60),
    consent_privacy_at: optionalTimestamp,
    consent_sponsors: z.preprocess((v) => {
      if (typeof v === "string") {
        const s = v.trim().toLowerCase();
        if (s === "true" || s === "1") return true;
        if (s === "false" || s === "0" || s === "") return false;
      }
      return v ?? false;
    }, z.boolean()),
    consent_sponsors_at: optionalTimestamp,
  })
  .superRefine((p, ctx) => {
    if (Boolean(p.consent_privacy_version) !== Boolean(p.consent_privacy_at)) {
      ctx.addIssue({ code: "custom", path: ["consent_privacy_version"], message: "consent pair required" });
    }
  });

const aliases: Record<string, string> = {
  "e-mail": "email",
  nome: "name",
  level: "education_level",
};

function normalizeKeys(row: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    const k = key.trim().toLowerCase();
    const canonical = aliases[k] ?? k;
    if (canonical in out) throw new Error("Campo repetido na entrada: " + canonical);
    out[canonical] = value;
  }
  return out;
}

function parseCsv(text: string): Record<string, unknown>[] {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  // The header is a simple list of known field names; detect the common separators.
  const delimiter = firstLine.includes(";") ? ";" : firstLine.includes("\t") ? "\t" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      if (field !== "") throw new Error("CSV inválido: aspas no meio de um campo.");
      quoted = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (quoted) throw new Error("CSV inválido: aspas não fechadas.");
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  const nonEmpty = rows.filter((r) => !(r.length === 1 && r[0].trim() === ""));
  if (nonEmpty.length === 0) return [];
  const headers = nonEmpty[0].map((h) => h.trim().toLowerCase());
  const canonical = headers.map((h) => aliases[h] ?? h);
  if (new Set(canonical).size !== canonical.length) throw new Error("CSV inválido: cabeçalho com colunas repetidas.");
  if (!canonical.includes("email") || !canonical.includes("name")) {
    throw new Error("O CSV precisa de um cabeçalho com as colunas email e name.");
  }

  return nonEmpty.slice(1).map((r, i) => {
    if (r.length !== headers.length) {
      throw new Error("CSV inválido: o registro " + (i + 1) + " não tem o mesmo número de colunas do cabeçalho.");
    }
    return Object.fromEntries(canonical.map((h, j) => [h, r[j]]));
  });
}

/** Parses a CSV or JSON list. Fails before any write if an entry is invalid. */
export function parseHackathonApproved(content: string, filename = ""): HackathonApproved[] {
  const text = content.replace(/^\uFEFF/, "");
  const isJson = filename.toLowerCase().endsWith(".json") || (!filename && /^\s*[[{]/.test(text));
  let raw: Record<string, unknown>[];

  if (isJson) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error("JSON inválido na lista de aprovados do hackathon.");
    }
    if (!Array.isArray(parsed)) throw new Error("O JSON precisa ser uma lista de objetos com email e name.");
    raw = parsed.map((item, i) => {
      if (typeof item !== "object" || item === null || Array.isArray(item)) {
        throw new Error("Registro " + (i + 1) + " do JSON não é um objeto.");
      }
      return normalizeKeys(item as Record<string, unknown>);
    });
  } else {
    raw = parseCsv(text);
  }

  const people = new Map<string, HackathonApproved>();
  raw.forEach((item, i) => {
    const result = personSchema.safeParse(item);
    if (!result.success) {
      const fields = [...new Set(result.error.issues.map((issue) => issue.path.join(".")))].join(", ");
      throw new Error("Registro " + (i + 1) + " inválido na lista de aprovados do hackathon: " + fields + ".");
    }
    const p = result.data;
    if (!people.has(p.email)) {
      people.set(p.email, {
        ...p,
        consent_sponsors_at: p.consent_sponsors ? p.consent_sponsors_at : null,
      });
    }
  });
  return [...people.values()];
}
