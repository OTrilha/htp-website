/**
 * Day 1 approval run. Admin-only: run it by hand from frontend/, never exposed
 * as a route. Run after the hackathon result.
 *
 *   npm run approve:day1 -- --hackathon-approved aprovados.csv            # dry run (default)
 *   npm run approve:day1 -- --hackathon-approved aprovados.csv --apply    # writes
 *   npm run approve:day1 -- --hackathon-approved aprovados.json --registrations dia1.json
 *
 * --hackathon-approved: CSV or JSON list; email and name are required, other
 *   fields are optional. Format documented in DAY1-REGISTRATION.md.
 * --registrations: optional JSON export of day1_registrations
 *   ([{ id, email, status, created_at, source }]). Without it, the script reads
 *   DATABASE_URL from the environment or from .env.local.
 * Without --apply nothing is written.
 */
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

import type { Day1ApprovalCandidate } from "../lib/register/day1-approval";
import { runDay1Approval } from "../lib/register/day1-approval-run";
import { parseHackathonApproved } from "../lib/register/day1-hackathon";
import { neonDay1Repository } from "../lib/register/day1-repository";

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

async function main() {
  const hackathonFile = arg("--hackathon-approved");
  const registrationsFile = arg("--registrations");
  const apply = process.argv.includes("--apply");

  if (!hackathonFile || hackathonFile.startsWith("--")) {
    console.error("Uso: npm run approve:day1 -- --hackathon-approved <arquivo.csv|arquivo.json> [--registrations <json>] [--apply]");
    process.exit(1);
  }
  if (!/\.(csv|json)$/i.test(hackathonFile)) {
    console.error("--hackathon-approved precisa ser um arquivo .csv ou .json.");
    process.exit(1);
  }
  if (apply && registrationsFile) {
    console.error("--apply só funciona lendo do banco (sem --registrations).");
    process.exit(1);
  }

  const hackathon = parseHackathonApproved(readFileSync(hackathonFile, "utf8"), hackathonFile);

  let registrations: Day1ApprovalCandidate[];
  if (registrationsFile) {
    const raw = JSON.parse(readFileSync(registrationsFile, "utf8")) as Record<string, unknown>[];
    registrations = raw.map((row) => ({
      id: String(row.id),
      email: String(row.email),
      status: row.status as Day1ApprovalCandidate["status"],
      createdAt: String(row.created_at ?? row.createdAt),
      source: typeof row.source === "string" ? row.source : null,
    }));
  } else {
    loadEnvLocal();
    registrations = await neonDay1Repository.list();
  }

  const { plan, newHackathon } = await runDay1Approval({
    registrations,
    hackathon,
    apply,
    repository: apply ? neonDay1Repository : undefined,
  });

  console.log("Inscrições no dia 1: " + registrations.length);
  console.log("Aprovados no hackathon já inscritos (vaga garantida): " + plan.hackathonApproved.length);
  console.log("Aprovados no hackathon sem inscrição no dia 1 (nova inscrição aprovada): " + newHackathon.length);
  console.log("Aprovados nas 150 vagas públicas: " + plan.publicApproved.length);
  console.log("Lista de espera: " + plan.waitlist.length);
  console.log("Ignorados (cancelados ou recusados): " + plan.skipped.length);

  if (!apply) {
    console.log("Simulação: nada foi gravado. Rode de novo com --apply para gravar.");
    return;
  }
  console.log("Inscrições e status gravados.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
