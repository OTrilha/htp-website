import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { getEmailProvider, type EmailProvider } from "./day1-email";
import { fallbackInbox, type FallbackResult } from "./day1-fallback";
import { isDay1MockMode } from "./day1-repository";
import type { HackathonInsertInput } from "./hackathon-repository";

export type HackathonFallbackRecord = {
  version: 1;
  kind: "hackathon";
  submissionId: string;
  requestId: string;
  receivedAt: string;
  data: HackathonInsertInput;
};

export const HACKATHON_FALLBACK_SUBJECT = "[HTP Hackathon][contingência]";
export const HACKATHON_FALLBACK_MARKER_START = "-----BEGIN HTP HACKATHON FALLBACK-----";
export const HACKATHON_FALLBACK_MARKER_END = "-----END HTP HACKATHON FALLBACK-----";

export function hackathonFallbackInbox(): string {
  return process.env.HACKATHON_FALLBACK_EMAIL?.trim() || fallbackInbox();
}

export function buildHackathonFallbackEmail(record: HackathonFallbackRecord) {
  const encoded = Buffer.from(JSON.stringify(record), "utf8").toString("base64");
  const roleLine =
    record.data.role === "leader"
      ? "Papel: líder | Equipe: " + (record.data.teamName ?? "-") + " | Vídeo: " + (record.data.videoUrl ?? "-")
      : record.data.role === "member"
        ? "Papel: integrante | Código da equipe: " + (record.data.teamCode ?? "-")
        : "Papel: sem equipe (solo)";
  const text = [
    "Uma inscrição do Hackathon (Dia 2) não pôde ser gravada no banco e foi guardada neste e-mail.",
    "",
    "Código do envio: " + record.submissionId,
    "Código da requisição: " + record.requestId,
    "Recebida em: " + record.receivedAt,
    roleLine,
    "Contato: " + record.data.name + " <" + record.data.email + ">",
    "",
    HACKATHON_FALLBACK_MARKER_START,
    encoded,
    HACKATHON_FALLBACK_MARKER_END,
  ].join("\n");
  return {
    subject: HACKATHON_FALLBACK_SUBJECT + " " + record.submissionId,
    text,
    html: "<pre>" + text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>",
  };
}

export function parseHackathonFallbackRecords(content: string): HackathonFallbackRecord[] {
  const records: HackathonFallbackRecord[] = [];
  const blocks = content.split(HACKATHON_FALLBACK_MARKER_START).slice(1);
  for (const block of blocks) {
    const encoded = block.split(HACKATHON_FALLBACK_MARKER_END)[0].replace(/\s+/g, "");
    records.push(JSON.parse(Buffer.from(encoded, "base64").toString("utf8")) as HackathonFallbackRecord);
  }
  if (records.length > 0) return records;
  const parsed = JSON.parse(content) as unknown;
  return (Array.isArray(parsed) ? parsed : [parsed]) as HackathonFallbackRecord[];
}

const mockDir = () => path.resolve(".hackathon-fallback-mock");
const globalStore = globalThis as typeof globalThis & { __htpHackathonFallbackMock?: HackathonFallbackRecord[] };

export function getMockHackathonFallbackRecords(): HackathonFallbackRecord[] {
  globalStore.__htpHackathonFallbackMock ??= [];
  return globalStore.__htpHackathonFallbackMock;
}

export async function saveHackathonFallback(
  record: HackathonFallbackRecord,
  deps: { email?: EmailProvider } = {},
): Promise<FallbackResult> {
  if (isDay1MockMode() && process.env.DAY1_FALLBACK_MOCK !== "fail") {
    getMockHackathonFallbackRecords().push(record);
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
  await provider.send({ to: hackathonFallbackInbox(), ...buildHackathonFallbackEmail(record) });
  return { saved: true, via: "email" };
}
