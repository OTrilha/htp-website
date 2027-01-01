/**
 * Re-imports Day 1 registrations kept by the fallback (contingency emails).
 * Admin-only: run it by hand from frontend/, never exposed as a route.
 *
 *   npm run reimport:day1 -- --file contingencia.eml            # dry run (default)
 *   npm run reimport:day1 -- --file contingencia.txt --apply    # writes
 *   npm run reimport:day1 -- --dir .day1-fallback-mock --apply  # mock files
 *
 * --file accepts the saved email (.eml or the copied text) or a JSON record.
 * Without --apply nothing is written. Rows are inserted with
 * imported_from_fallback = true and the original submission_id, so running it
 * twice does not duplicate. The confirmation email is not sent again here;
 * use the resend flow if the person did not receive it.
 */
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import path from "node:path";

import { parseFallbackRecords, type Day1FallbackRecord } from "../lib/register/day1-fallback";
import { neonDay1Repository, type Day1InsertInput } from "../lib/register/day1-repository";
import { maskEmail } from "../lib/observability/redact";

function arg(name: string) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function loadEnvLocal() {
  const file = path.resolve(".env.local");
  if (process.env.DATABASE_URL || !existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*DATABASE_URL\s*=\s*(.*)\s*$/);
    if (match) process.env.DATABASE_URL = match[1].replace(/^["']|["']$/g, "");
  }
}

function readRecords(): Day1FallbackRecord[] {
  const file = arg("--file");
  const dir = arg("--dir");
  const records: Day1FallbackRecord[] = [];
  if (file) records.push(...parseFallbackRecords(readFileSync(file, "utf8")));
  if (dir && statSync(dir).isDirectory()) {
    for (const name of readdirSync(dir).filter((item) => item.endsWith(".json"))) {
      records.push(...parseFallbackRecords(readFileSync(path.join(dir, name), "utf8")));
    }
  }
  const seen = new Set<string>();
  return records.filter((record) => {
    if (!record?.submissionId || !record.data?.email) return false;
    if (seen.has(record.submissionId)) return false;
    seen.add(record.submissionId);
    return true;
  });
}

function revive(record: Day1FallbackRecord): Day1InsertInput {
  const data = record.data as Day1InsertInput & Record<string, unknown>;
  const date = (value: unknown) => (value ? new Date(value as string) : null);
  return {
    ...data,
    consentPrivacyAt: date(data.consentPrivacyAt) ?? new Date(record.receivedAt),
    consentSponsorsAt: date(data.consentSponsorsAt),
    consentEstudarAt: date(data.consentEstudarAt),
    submissionId: record.submissionId,
    importedFromFallback: true,
  };
}

async function main() {
  const apply = process.argv.includes("--apply");
  if (!arg("--file") && !arg("--dir")) {
    console.error("Uso: npm run reimport:day1 -- --file <email ou json> [--dir <pasta>] [--apply]");
    process.exit(1);
  }
  const records = readRecords();
  console.log(records.length + " registro(s) de contingência encontrado(s).");
  if (!apply) {
    for (const record of records) {
      console.log("- " + record.submissionId + " " + maskEmail(record.data.email) + " recebida em " + record.receivedAt);
    }
    console.log("Simulação: nada foi gravado. Use --apply para gravar no banco.");
    return;
  }

  loadEnvLocal();
  let inserted = 0;
  let replayed = 0;
  let duplicate = 0;
  let failed = 0;
  for (const record of records) {
    try {
      const result = await neonDay1Repository.insert(revive(record));
      if (result.inserted) inserted += 1;
      else if (result.replayed) replayed += 1;
      else duplicate += 1;
      console.log(
        "- " + record.submissionId + " " + maskEmail(record.data.email) + ": " +
          (result.inserted ? "gravada" : result.replayed ? "já reimportada" : "e-mail já inscrito"),
      );
    } catch (error) {
      failed += 1;
      const code = (error as { code?: string }).code;
      console.error("- " + record.submissionId + ": falhou" + (code ? " (" + code + ")" : ""));
    }
  }
  console.log("Gravadas: " + inserted + ". Já reimportadas: " + replayed + ". E-mail já inscrito: " + duplicate + ". Falhas: " + failed + ".");
  if (failed > 0) process.exit(1);
}

main().catch((error) => {
  console.error("Falha ao reimportar:", error instanceof Error ? error.name : "erro");
  process.exit(1);
});
