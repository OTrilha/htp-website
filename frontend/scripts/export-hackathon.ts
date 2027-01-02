/**
 * Exports Day 2 hackathon teams, solos and registrations as Google-Sheets-ready CSVs.
 * Admin-only: run by hand from frontend/, never exposed as a route.
 *
 *   npm run export:hackathon                          # writes to ./exports/hackathon without CPF
 *   npm run export:hackathon -- --out ./pasta         # custom output folder
 *   npm run export:hackathon -- --with-cpf            # includes CPF column
 *   npm run export:hackathon -- --input dados.json    # offline export from JSON dump
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { buildHackathonCsvs } from "../lib/register/hackathon-export";
import {
  neonHackathonRepository,
  type HackathonExportRegistration,
  type HackathonExportTeam,
} from "../lib/register/hackathon-repository";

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
  const outDir = path.resolve(arg("--out") ?? "exports/hackathon");
  const inputFile = arg("--input");
  const withCpf = process.argv.includes("--with-cpf");

  let data: { teams: HackathonExportTeam[]; registrations: HackathonExportRegistration[] };
  if (inputFile) {
    data = JSON.parse(readFileSync(inputFile, "utf8"));
  } else {
    loadEnvLocal();
    data = await neonHackathonRepository.exportAll();
  }

  const bundle = buildHackathonCsvs(data.teams, data.registrations, { withCpf });
  mkdirSync(outDir, { recursive: true });
  writeFileSync(path.join(outDir, "teams.csv"), bundle.teamsCsv, "utf8");
  writeFileSync(path.join(outDir, "solos.csv"), bundle.solosCsv, "utf8");
  writeFileSync(path.join(outDir, "registrations.csv"), bundle.registrationsCsv, "utf8");

  console.log("Exportação concluída em " + outDir + (withCpf ? " (com CPF)" : " (sem CPF)"));
  console.log(
    "Equipes: " +
      bundle.summary.totalTeams +
      " (" +
      bundle.summary.completeTeams +
      " com 3+ pessoas, " +
      bundle.summary.incompleteTeams +
      " abaixo de 3 para reagrupar)",
  );
  console.log("Sem equipe (solo): " + bundle.summary.totalSolos);
  console.log("Total de inscrições: " + bundle.summary.totalRegistrations);
}

main().catch((error) => {
  console.error("Falha ao exportar:", error instanceof Error ? error.name : "erro");
  process.exit(1);
});
