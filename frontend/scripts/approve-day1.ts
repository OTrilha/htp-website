/**
 * Day 1 approval run. Admin-only: run it by hand from frontend/, never exposed
 * as a route.
 *
 *   node scripts/approve-day1.ts --hackathon-approved aprovados.txt            # dry run, prints the plan
 *   node scripts/approve-day1.ts --hackathon-approved aprovados.txt --apply    # writes the statuses
 *   node scripts/approve-day1.ts --hackathon-approved aprovados.csv --registrations dia1.json
 *
 * --hackathon-approved: file with the emails approved for the hackathon, one per
 *   line (or a CSV whose first column is the email; a header line is ignored).
 * --registrations: optional JSON export of day1_registrations
 *   ([{ id, email, status, created_at }]). Without it, the script reads
 *   DATABASE_URL from the environment or from .env.local.
 * Without --apply nothing is written.
 *
 * Run with: npm run approve:day1 -- --hackathon-approved <arquivo> [--apply]
 * (uses tsx, no build step). See DAY1-REGISTRATION.md.
 */
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

import { planDay1Approval, type Day1ApprovalCandidate } from "../lib/register/day1-approval";
import { neonDay1Repository } from "../lib/register/day1-repository";

function arg(name: string) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function readEmails(file: string) {
  return readFileSync(file, "utf8")
    .split(/\r?\n/)
    .map((line) => line.split(/[,;\t]/)[0].replace(/^"|"$/g, "").trim())
    .filter((value) => value.includes("@"));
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

  if (!hackathonFile) {
    console.error("Uso: node scripts/approve-day1.ts --hackathon-approved <arquivo> [--registrations <json>] [--apply]");
    process.exit(1);
  }

  const hackathonEmails = readEmails(hackathonFile);

  let registrations: Day1ApprovalCandidate[];
  if (registrationsFile) {
    const raw = JSON.parse(readFileSync(registrationsFile, "utf8")) as Record<string, unknown>[];
    registrations = raw.map((row) => ({
      id: String(row.id),
      email: String(row.email),
      status: row.status as Day1ApprovalCandidate["status"],
      createdAt: String(row.created_at ?? row.createdAt),
    }));
  } else {
    loadEnvLocal();
    registrations = await neonDay1Repository.list();
  }

  const plan = planDay1Approval(registrations, hackathonEmails);
  const registered = new Set(registrations.map((row) => row.email.trim().toLowerCase()));
  const missing = hackathonEmails.filter((email) => !registered.has(email.trim().toLowerCase()));

  console.log(`Inscrições no dia 1: ${registrations.length}`);
  console.log(`Aprovados no hackathon (vaga garantida): ${plan.hackathonApproved.length}`);
  console.log(`Aprovados nas 150 vagas públicas: ${plan.publicApproved.length}`);
  console.log(`Lista de espera: ${plan.waitlist.length}`);
  console.log(`Ignorados (cancelados ou recusados): ${plan.skipped.length}`);
  console.log(`Aprovados no hackathon sem inscrição no dia 1: ${missing.length}`);

  if (!apply) {
    console.log("Simulação: nada foi gravado. Rode de novo com --apply para gravar.");
    return;
  }
  if (registrationsFile) {
    console.error("--apply só funciona lendo do banco (sem --registrations).");
    process.exit(1);
  }

  const now = new Date();
  await neonDay1Repository.setStatus([...plan.hackathonApproved, ...plan.publicApproved], "approved", now);
  await neonDay1Repository.setStatus(plan.waitlist, "waitlist", now);
  console.log("Status gravados.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
