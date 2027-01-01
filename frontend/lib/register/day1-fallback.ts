import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { getEmailProvider, type EmailProvider } from "./day1-email";
import { isDay1MockMode, type Day1InsertInput } from "./day1-repository";

/**
 * Last resort when the database is unavailable after retries: the full
 * submission is emailed to the organisation inbox through the existing Resend
 * provider, so the registration is not lost and the person can be contacted.
 * The email contains personal data, including CPF. See DAY1-REGISTRATION.md.
 */

export type Day1FallbackRecord = {
  version: 1;
  submissionId: string;
  requestId: string;
  receivedAt: string;
  data: Day1InsertInput;
};

export const DAY1_FALLBACK_SUBJECT = "[HTP Dia 1][contingência]";
export const DAY1_FALLBACK_MARKER_START = "-----BEGIN HTP DAY1 FALLBACK-----";
export const DAY1_FALLBACK_MARKER_END = "-----END HTP DAY1 FALLBACK-----";

export function fallbackInbox(): string {
  return process.env.DAY1_FALLBACK_EMAIL?.trim() || "trilhaufpb@gmail.com";
}

export function buildFallbackEmail(record: Day1FallbackRecord) {
  const encoded = Buffer.from(JSON.stringify(record), "utf8").toString("base64");
  const text = [
    "Uma inscrição do Dia 1 não pôde ser gravada no banco e foi guardada neste e-mail.",
    "Guarde este e-mail e reimporte com: npm run reimport:day1 -- --file <arquivo> (veja DAY1-REGISTRATION.md).",
    "",
    "Código do envio: " + record.submissionId,
    "Código da requisição: " + record.requestId,
    "Recebida em: " + record.receivedAt,
    "",
    "Contato: " + record.data.name + " <" + record.data.email + ">",
    "",
    DAY1_FALLBACK_MARKER_START,
    encoded,
    DAY1_FALLBACK_MARKER_END,
  ].join("\n");
  return {
    subject: DAY1_FALLBACK_SUBJECT + " " + record.submissionId,
    text,
    html: "<pre>" + text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>",
  };
}

/** Reads fallback records from an email body (text or the base64 block) or a JSON file. */
export function parseFallbackRecords(content: string): Day1FallbackRecord[] {
  const records: Day1FallbackRecord[] = [];
  const blocks = content.split(DAY1_FALLBACK_MARKER_START).slice(1);
  for (const block of blocks) {
    const encoded = block.split(DAY1_FALLBACK_MARKER_END)[0].replace(/\s+/g, "");
    records.push(JSON.parse(Buffer.from(encoded, "base64").toString("utf8")) as Day1FallbackRecord);
  }
  if (records.length > 0) return records;

  const parsed = JSON.parse(content) as unknown;
  const list = Array.isArray(parsed) ? parsed : [parsed];
  return list.map((item) => {
    const record = item as Partial<Day1FallbackRecord> & { text?: string };
    if (typeof record.text === "string" && record.text.includes(DAY1_FALLBACK_MARKER_START)) {
      return parseFallbackRecords(record.text)[0];
    }
    return record as Day1FallbackRecord;
  });
}

const mockDir = () => path.resolve(".day1-fallback-mock");
const globalStore = globalThis as typeof globalThis & { __htpDay1FallbackMock?: Day1FallbackRecord[] };

export function getMockFallbackRecords(): Day1FallbackRecord[] {
  globalStore.__htpDay1FallbackMock ??= [];
  return globalStore.__htpDay1FallbackMock;
}

export type FallbackResult = { saved: boolean; via: "email" | "mock" | "none" };

export async function saveDay1Fallback(
  record: Day1FallbackRecord,
  deps: { email?: EmailProvider } = {},
): Promise<FallbackResult> {
  if (isDay1MockMode() && process.env.DAY1_FALLBACK_MOCK !== "fail") {
    getMockFallbackRecords().push(record);
    try {
      await mkdir(mockDir(), { recursive: true });
      await writeFile(path.join(mockDir(), record.submissionId + ".json"), JSON.stringify(record, null, 2));
    } catch {
      // Memory copy is enough for local testing.
    }
    return { saved: true, via: "mock" };
  }

  const provider = deps.email ?? getEmailProvider();
  if (provider.name === "none") return { saved: false, via: "none" };
  await provider.send({ to: fallbackInbox(), ...buildFallbackEmail(record) });
  return { saved: true, via: "email" };
}

export async function readMockFallbackFiles(): Promise<Day1FallbackRecord[]> {
  try {
    const files = await readdir(mockDir());
    return await Promise.all(
      files.filter((f) => f.endsWith(".json")).map(async (f) => JSON.parse(await readFile(path.join(mockDir(), f), "utf8"))),
    );
  } catch {
    return [];
  }
}
