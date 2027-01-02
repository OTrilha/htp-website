import { HACKATHON_MAX_TEAM_SIZE, HACKATHON_MIN_TEAM_SIZE } from "@/content/hackathon";

import type { HackathonExportRegistration, HackathonExportTeam } from "./hackathon-repository";

function csvCell(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(str)) return '"' + str.replace(/"/g, '""') + '"';
  return str;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  // UTF-8 BOM so Google Sheets and Excel import Portuguese accents cleanly.
  const lines = [headers.map(csvCell).join(",")];
  for (const row of rows) lines.push(row.map(csvCell).join(","));
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}

export type HackathonCsvBundle = {
  teamsCsv: string;
  solosCsv: string;
  registrationsCsv: string;
  summary: {
    totalTeams: number;
    completeTeams: number;
    incompleteTeams: number;
    totalSolos: number;
    totalRegistrations: number;
  };
};

/**
 * Generates Google-Sheets-ready CSVs for teams, solos and all registrations.
 * CPF is excluded unless withCpf is true.
 */
export function buildHackathonCsvs(
  teams: HackathonExportTeam[],
  registrations: HackathonExportRegistration[],
  options: { withCpf?: boolean } = {},
): HackathonCsvBundle {
  const withCpf = Boolean(options.withCpf);
  const byTeam = new Map<string, HackathonExportRegistration[]>();
  for (const reg of registrations) {
    if (!reg.teamId) continue;
    const list = byTeam.get(reg.teamId) ?? [];
    list.push(reg);
    byTeam.set(reg.teamId, list);
  }

  let completeTeams = 0;
  let incompleteTeams = 0;

  const teamHeaders = [
    "code",
    "name",
    "video_url",
    "member_count",
    "capacity",
    "evaluation_status",
    "needs_merge",
    "leader_name",
    "leader_email",
    "members",
    "created_at",
  ];
  const teamRows = teams.map((team) => {
    const members = byTeam.get(team.id) ?? [];
    const count = members.length;
    const needsMerge = count < HACKATHON_MIN_TEAM_SIZE;
    if (needsMerge) incompleteTeams += 1;
    else completeTeams += 1;
    const leader = members.find((m) => m.role === "leader");
    return [
      team.code,
      team.name,
      team.videoUrl,
      count,
      `${count} de ${HACKATHON_MAX_TEAM_SIZE}`,
      needsMerge ? "incompleta (< 3)" : "pronta para avaliação",
      needsMerge ? "sim" : "não",
      leader?.name ?? "",
      leader?.email ?? "",
      members.map((m) => m.name).join("; "),
      team.createdAt,
    ];
  });

  const regHeaders = [
    "id",
    "role",
    "team_code",
    "team_name",
    "status",
    "name",
    "email",
    ...(withCpf ? ["cpf"] : []),
    "birth_date",
    "birth_state",
    "phone",
    "city",
    "state",
    "education_level",
    "institution",
    "course",
    "current_period",
    "expected_graduation",
    "shirt_size",
    "github",
    "linkedin",
    "website",
    "pitch",
    "achievements",
    "top_project",
    "top_project_role",
    "top_project_link",
    "extra_answer",
    "consent_sponsors",
    "consent_estudar",
    "imported_from_fallback",
    "created_at",
  ];

  const toRegRow = (r: HackathonExportRegistration) => [
    r.id,
    r.role,
    r.teamCode ?? "",
    r.teamName ?? "",
    r.status,
    r.name,
    r.email,
    ...(withCpf ? [r.cpf] : []),
    r.birthDate,
    r.birthState,
    r.phone,
    r.city,
    r.state,
    r.educationLevel,
    r.institution ?? "",
    r.educationLevel === "high_school" ? "" : (r.course ?? ""),
    r.currentPeriod ?? "",
    r.expectedGraduation ?? "",
    r.shirtSize,
    r.github ?? "",
    r.linkedin ?? "",
    r.website ?? "",
    r.pitch,
    r.achievements,
    r.topProject,
    r.topProjectRole,
    r.topProjectLink ?? "",
    r.extraAnswer ?? "",
    r.consentSponsors ? "sim" : "não",
    r.consentEstudar ? "sim" : "não",
    r.importedFromFallback ? "sim" : "não",
    r.createdAt,
  ];

  const solos = registrations.filter((r) => r.role === "solo");

  return {
    teamsCsv: toCsv(teamHeaders, teamRows),
    solosCsv: toCsv(regHeaders, solos.map(toRegRow)),
    registrationsCsv: toCsv(regHeaders, registrations.map(toRegRow)),
    summary: {
      totalTeams: teams.length,
      completeTeams,
      incompleteTeams,
      totalSolos: solos.length,
      totalRegistrations: registrations.length,
    },
  };
}
