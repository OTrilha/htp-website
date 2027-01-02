import { neon } from "@neondatabase/serverless";

import { HACKATHON_MAX_TEAM_SIZE } from "@/content/hackathon";

import { isDay1MockMode, type Day1DbOptions } from "./day1-repository";
import { generateTeamCode } from "./hackathon-code";
import type { HackathonRole, HackathonStatus } from "./hackathon-schema";

export type HackathonTeamSummary = {
  id: string;
  code: string;
  leaderFirstName: string;
  memberFirstNames: string[];
  memberCount: number;
  maxMembers: number;
  isFull: boolean;
};

export type HackathonInsertInput = {
  role: HackathonRole;
  videoUrl?: string;
  teamCode?: string;

  email: string;
  name: string;
  birthDate: string;
  phone: string;
  city: string;
  state: string;
  cpf: string;
  birthState: string;

  educationLevel: string;
  institution?: string;
  course?: string;
  currentPeriod?: string;
  expectedGraduation?: string;
  shirt: string;
  github?: string;
  linkedin?: string;
  website?: string;

  pitch: string;
  achievement1: string;
  achievement2: string;
  topProject: string;
  topProjectRole: string;
  topProjectLink?: string;
  extraAnswer?: string;

  locale: "pt" | "en";
  consentPrivacyVersion: string;
  consentPrivacyAt: Date;
  consentSponsors: boolean;
  consentSponsorsAt: Date | null;
  consentEstudar: boolean;
  consentEstudarAt: Date | null;

  userAgent?: string;
  submissionId?: string;
  importedFromFallback?: boolean;
};

export type HackathonInsertOutcome =
  | { kind: "inserted"; teamCode?: string; leaderFirstName?: string }
  | { kind: "replayed"; teamCode?: string; leaderFirstName?: string }
  | { kind: "duplicate" }
  | { kind: "team_not_found" }
  | { kind: "team_full"; leaderFirstName: string };

export type HackathonResendRecipient = {
  email: string;
  name: string;
  role: HackathonRole;
  teamCode?: string;
  leaderFirstName?: string;
  locale: "pt" | "en";
};

export type HackathonExportTeam = {
  id: string;
  code: string;
  videoUrl: string;
  createdAt: string;
};

export type HackathonExportRegistration = {
  id: string;
  email: string;
  role: HackathonRole;
  teamId: string | null;
  teamCode: string | null;
  name: string;
  birthDate: string;
  phone: string;
  city: string;
  state: string;
  cpf: string;
  birthState: string;
  educationLevel: string;
  institution: string | null;
  course: string | null;
  currentPeriod: string | null;
  expectedGraduation: string | null;
  shirtSize: string;
  github: string | null;
  linkedin: string | null;
  website: string | null;
  pitch: string;
  achievement1: string;
  achievement2: string;
  topProject: string;
  topProjectRole: string;
  topProjectLink: string | null;
  extraAnswer: string | null;
  status: HackathonStatus;
  consentSponsors: boolean;
  consentEstudar: boolean;
  importedFromFallback: boolean;
  createdAt: string;
};

export const HACKATHON_RESEND_LIMIT = 3;
export const HACKATHON_RESEND_WINDOW_MS = 60 * 60 * 1000;

export interface HackathonRepository {
  findTeamByCode(code: string, options?: Day1DbOptions): Promise<HackathonTeamSummary | null>;
  insertLeader(
    input: HackathonInsertInput,
    codeGenerator?: () => string,
    options?: Day1DbOptions,
  ): Promise<HackathonInsertOutcome>;
  insertMember(input: HackathonInsertInput, options?: Day1DbOptions): Promise<HackathonInsertOutcome>;
  insertSolo(input: HackathonInsertInput, options?: Day1DbOptions): Promise<HackathonInsertOutcome>;
  claimResend(email: string, now: Date, options?: Day1DbOptions): Promise<HackathonResendRecipient | null>;
  markConfirmationSent(email: string, at: Date): Promise<void>;
  exportAll(): Promise<{ teams: HackathonExportTeam[]; registrations: HackathonExportRegistration[] }>;
}

function firstNameOf(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] || fullName.trim();
}

function db(options: Day1DbOptions = {}) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Missing DATABASE_URL.");
  return neon(url, options.signal ? { fetchOptions: { signal: options.signal } } : undefined);
}

async function checkReplay(
  sql: ReturnType<typeof db>,
  email: string,
  submissionId?: string,
): Promise<{ replayed: boolean; teamCode?: string; leaderFirstName?: string }> {
  if (!submissionId) return { replayed: false };
  const rows = (await sql`
    select r.id, t.code as team_code, (select l.name from hackathon_registrations l where l.team_id = t.id and l.role = 'leader' limit 1) as leader_name
    from hackathon_registrations r
    left join hackathon_teams t on t.id = r.team_id
    where r.submission_id = ${submissionId}::uuid and r.email = ${email}
    limit 1
  `) as Record<string, unknown>[];
  if (rows.length === 0) return { replayed: false };
  return {
    replayed: true,
    teamCode: rows[0].team_code ? String(rows[0].team_code) : undefined,
    leaderFirstName: rows[0].leader_name ? firstNameOf(String(rows[0].leader_name)) : undefined,
  };
}

export const neonHackathonRepository: HackathonRepository = {
  async findTeamByCode(code, options) {
    const sql = db(options);
    const teams = (await sql`
      select id, code from hackathon_teams where code = ${code} limit 1
    `) as Record<string, unknown>[];
    const team = teams[0];
    if (!team) return null;

    const members = (await sql`
      select name, role from hackathon_registrations
      where team_id = ${String(team.id)}::uuid
      order by (role = 'leader') desc, created_at asc
    `) as Record<string, unknown>[];

    const memberFirstNames = members.map((row) => firstNameOf(String(row.name)));
    return {
      id: String(team.id),
      code: String(team.code),
      leaderFirstName: firstNameOf(String(members.find((m) => m.role === "leader")?.name ?? '')),
      memberFirstNames,
      memberCount: members.length,
      maxMembers: HACKATHON_MAX_TEAM_SIZE,
      isFull: members.length >= HACKATHON_MAX_TEAM_SIZE,
    };
  },

  async insertLeader(input, codeGenerator = generateTeamCode, options) {
    const sql = db(options);
    const replay = await checkReplay(sql, input.email, input.submissionId);
    if (replay.replayed) {
      return { kind: "replayed", teamCode: replay.teamCode, leaderFirstName: replay.leaderFirstName };
    }

    const existingEmail = (await sql`
      select 1 from hackathon_registrations where email = ${input.email} limit 1
    `) as Record<string, unknown>[];
    if (existingEmail.length > 0) return { kind: "duplicate" };

    // Retry on the very unlikely chance a generated HTP-XXXX code already exists.
    for (let attempt = 0; attempt < 6; attempt++) {
      const code = codeGenerator();
      try {
        // Single writable CTE: creates team and leader registration atomically.
        const rows = (await sql`
          with new_team as (
            insert into hackathon_teams (code, video_url)
            values (${code}, ${input.videoUrl ?? ""})
            returning id, code
          ),
          new_reg as (
            insert into hackathon_registrations (
              email, role, team_id,
              name, birth_date, phone, city, state, cpf, birth_state,
              education_level, institution, course, current_period, expected_graduation,
              shirt_size, github, linkedin, website,
              pitch, achievement_1, achievement_2, top_project, top_project_role, top_project_link, extra_answer,
              locale, consent_privacy_version, consent_privacy_at,
              consent_sponsors, consent_sponsors_at, consent_estudar, consent_estudar_at,
              user_agent, submission_id, imported_from_fallback
            )
            select
              ${input.email}, 'leader', new_team.id,
              ${input.name}, ${input.birthDate}::date, ${input.phone}, ${input.city}, ${input.state},
              ${input.cpf}, ${input.birthState},
              ${input.educationLevel}, ${input.institution ?? null}, ${input.course ?? null},
              ${input.currentPeriod ?? null}, ${input.expectedGraduation ?? null},
              ${input.shirt}, ${input.github ?? null}, ${input.linkedin ?? null}, ${input.website ?? null},
              ${input.pitch}, ${input.achievement1}, ${input.achievement2}, ${input.topProject}, ${input.topProjectRole},
              ${input.topProjectLink ?? null}, ${input.extraAnswer ?? null},
              ${input.locale}, ${input.consentPrivacyVersion}, ${input.consentPrivacyAt.toISOString()}::timestamptz,
              ${input.consentSponsors}, ${input.consentSponsorsAt?.toISOString() ?? null}::timestamptz,
              ${input.consentEstudar}, ${input.consentEstudarAt?.toISOString() ?? null}::timestamptz,
              ${input.userAgent ?? null}, ${input.submissionId ?? null}::uuid, ${input.importedFromFallback ?? false}
            from new_team
            returning id, team_id
          ),
          linked as (
            update hackathon_teams
            set leader_registration_id = new_reg.id
            from new_reg
            where hackathon_teams.id = new_reg.team_id
            returning hackathon_teams.code
          )
          select code from linked
        `) as Record<string, unknown>[];

        if (rows.length > 0) {
          return { kind: "inserted", teamCode: String(rows[0].code), leaderFirstName: firstNameOf(input.name) };
        }
      } catch (error) {
        const pgCode = (error as { code?: string; constraint?: string }).code;
        const constraint = (error as { constraint?: string }).constraint ?? "";
        const message = error instanceof Error ? error.message : "";
        if (pgCode === "23505") {
          if (constraint.includes("hackathon_teams_code") || message.includes("hackathon_teams_code")) {
            continue;
          }
          const raceReplay = await checkReplay(sql, input.email, input.submissionId);
          if (raceReplay.replayed) {
            return { kind: "replayed", teamCode: raceReplay.teamCode, leaderFirstName: raceReplay.leaderFirstName };
          }
          return { kind: "duplicate" };
        }
        throw error;
      }
    }
    throw new Error("Could not generate a unique team code.");
  },

  async insertMember(input, options) {
    const sql = db(options);
    const replay = await checkReplay(sql, input.email, input.submissionId);
    if (replay.replayed) {
      return { kind: "replayed", teamCode: replay.teamCode, leaderFirstName: replay.leaderFirstName };
    }

    const code = input.teamCode ?? "";
    // Lock the team row via FOR UPDATE inside a single transaction/CTE so two
    // concurrent 4th-seat requests cannot exceed HACKATHON_MAX_TEAM_SIZE.
    try {
      const rows = (await sql`
        with target_team as (
          select id, code from hackathon_teams where code = ${code} for update
        ),
        member_count as (
          select count(*)::int as cnt
          from hackathon_registrations r
          join target_team t on t.id = r.team_id
        ),
        inserted as (
          insert into hackathon_registrations (
            email, role, team_id,
            name, birth_date, phone, city, state, cpf, birth_state,
            education_level, institution, course, current_period, expected_graduation,
            shirt_size, github, linkedin, website,
            pitch, achievement_1, achievement_2, top_project, top_project_role, top_project_link, extra_answer,
            locale, consent_privacy_version, consent_privacy_at,
            consent_sponsors, consent_sponsors_at, consent_estudar, consent_estudar_at,
            user_agent, submission_id, imported_from_fallback
          )
          select
            ${input.email}, 'member', t.id,
            ${input.name}, ${input.birthDate}::date, ${input.phone}, ${input.city}, ${input.state},
            ${input.cpf}, ${input.birthState},
            ${input.educationLevel}, ${input.institution ?? null}, ${input.course ?? null},
            ${input.currentPeriod ?? null}, ${input.expectedGraduation ?? null},
            ${input.shirt}, ${input.github ?? null}, ${input.linkedin ?? null}, ${input.website ?? null},
            ${input.pitch}, ${input.achievement1}, ${input.achievement2}, ${input.topProject}, ${input.topProjectRole},
            ${input.topProjectLink ?? null}, ${input.extraAnswer ?? null},
            ${input.locale}, ${input.consentPrivacyVersion}, ${input.consentPrivacyAt.toISOString()}::timestamptz,
            ${input.consentSponsors}, ${input.consentSponsorsAt?.toISOString() ?? null}::timestamptz,
            ${input.consentEstudar}, ${input.consentEstudarAt?.toISOString() ?? null}::timestamptz,
            ${input.userAgent ?? null}, ${input.submissionId ?? null}::uuid, ${input.importedFromFallback ?? false}
          from target_team t, member_count m
          where m.cnt < ${HACKATHON_MAX_TEAM_SIZE}
          on conflict (email) do nothing
          returning id
        )
        select
          (select code from target_team) as team_code,
          (select l.name from hackathon_registrations l join target_team tt on tt.id = l.team_id where l.role = 'leader' limit 1) as leader_name,
          (select cnt from member_count) as member_count,
          (select count(*)::int from inserted) as inserted_count
      `) as Record<string, unknown>[];

      const row = rows[0];
      if (!row || !row.team_code) return { kind: "team_not_found" };
      if (Number(row.inserted_count) > 0) {
        return { kind: "inserted", teamCode: String(row.team_code), leaderFirstName: firstNameOf(String(row.leader_name ?? "")) };
      }
      if (Number(row.member_count) >= HACKATHON_MAX_TEAM_SIZE) {
        return { kind: "team_full", leaderFirstName: firstNameOf(String(row.leader_name ?? "")) };
      }
      const afterReplay = await checkReplay(sql, input.email, input.submissionId);
      if (afterReplay.replayed) {
        return { kind: "replayed", teamCode: afterReplay.teamCode, leaderFirstName: afterReplay.leaderFirstName };
      }
      return { kind: "duplicate" };
    } catch (error) {
      if ((error as { code?: string }).code === "23505") {
        const raceReplay = await checkReplay(sql, input.email, input.submissionId);
        if (raceReplay.replayed) {
          return { kind: "replayed", teamCode: raceReplay.teamCode, leaderFirstName: raceReplay.leaderFirstName };
        }
        return { kind: "duplicate" };
      }
      throw error;
    }
  },

  async insertSolo(input, options) {
    const sql = db(options);
    let rows: Record<string, unknown>[];
    try {
      rows = (await sql`
        insert into hackathon_registrations (
          email, role, team_id,
          name, birth_date, phone, city, state, cpf, birth_state,
          education_level, institution, course, current_period, expected_graduation,
          shirt_size, github, linkedin, website,
          pitch, achievement_1, achievement_2, top_project, top_project_role, top_project_link, extra_answer,
          locale, consent_privacy_version, consent_privacy_at,
          consent_sponsors, consent_sponsors_at, consent_estudar, consent_estudar_at,
          user_agent, submission_id, imported_from_fallback
        )
        values (
          ${input.email}, 'solo', null,
          ${input.name}, ${input.birthDate}::date, ${input.phone}, ${input.city}, ${input.state},
          ${input.cpf}, ${input.birthState},
          ${input.educationLevel}, ${input.institution ?? null}, ${input.course ?? null},
          ${input.currentPeriod ?? null}, ${input.expectedGraduation ?? null},
          ${input.shirt}, ${input.github ?? null}, ${input.linkedin ?? null}, ${input.website ?? null},
          ${input.pitch}, ${input.achievement1}, ${input.achievement2}, ${input.topProject}, ${input.topProjectRole},
          ${input.topProjectLink ?? null}, ${input.extraAnswer ?? null},
          ${input.locale}, ${input.consentPrivacyVersion}, ${input.consentPrivacyAt.toISOString()}::timestamptz,
          ${input.consentSponsors}, ${input.consentSponsorsAt?.toISOString() ?? null}::timestamptz,
          ${input.consentEstudar}, ${input.consentEstudarAt?.toISOString() ?? null}::timestamptz,
          ${input.userAgent ?? null}, ${input.submissionId ?? null}::uuid, ${input.importedFromFallback ?? false}
        )
        on conflict (email) do nothing
        returning id
      `) as Record<string, unknown>[];
    } catch (error) {
      if (!input.submissionId || (error as { code?: string }).code !== "23505") throw error;
      rows = [];
    }

    if (rows.length > 0) return { kind: "inserted" };
    const replay = await checkReplay(sql, input.email, input.submissionId);
    if (replay.replayed) return { kind: "replayed" };
    return { kind: "duplicate" };
  },

  async claimResend(email, now, options) {
    const at = now.toISOString();
    const cutoff = new Date(now.getTime() - HACKATHON_RESEND_WINDOW_MS).toISOString();
    const rows = (await db(options)`
      update hackathon_registrations
      set resend_count = case
            when resend_window_started_at is null or resend_window_started_at <= ${cutoff}::timestamptz then 1
            else resend_count + 1
          end,
          resend_window_started_at = case
            when resend_window_started_at is null or resend_window_started_at <= ${cutoff}::timestamptz then ${at}::timestamptz
            else resend_window_started_at
          end
      where email = ${email}
        and (
          resend_window_started_at is null
          or resend_window_started_at <= ${cutoff}::timestamptz
          or resend_count < ${HACKATHON_RESEND_LIMIT}
        )
      returning email, name, role, locale, team_id
    `) as Record<string, unknown>[];
    // Simpler query without cross join on solo rows:
    if (rows.length > 0) {
      const row = rows[0];
      let teamCode: string | undefined;
      let leaderFirstName: string | undefined;
      if (row.team_id) {
        const teamRows = (await db(options)`
          select t.code, (select l.name from hackathon_registrations l where l.team_id = t.id and l.role = 'leader' limit 1) as name from hackathon_teams t where t.id = ${String(row.team_id)}::uuid limit 1
        `) as Record<string, unknown>[];
        if (teamRows[0]) {
          teamCode = String(teamRows[0].code);
          leaderFirstName = firstNameOf(String(teamRows[0].name ?? ""));
        }
      }
      return {
        email: String(row.email),
        name: String(row.name),
        role: String(row.role) as HackathonRole,
        teamCode,
        leaderFirstName,
        locale: row.locale === "en" ? "en" : "pt",
      };
    }
    return null;
  },

  async markConfirmationSent(email, at) {
    await db()`
      update hackathon_registrations set confirmation_sent_at = ${at.toISOString()}::timestamptz
      where email = ${email}
    `;
  },

  async exportAll() {
    const sql = db();
    const teamRows = (await sql`
      select id, code, video_url, created_at
      from hackathon_teams
      order by created_at asc
    `) as Record<string, unknown>[];
    const regRows = (await sql`
      select
        r.id, r.email, r.role, r.team_id, t.code as team_code,
        r.name, to_char(r.birth_date, 'YYYY-MM-DD') as birth_date, r.phone, r.city, r.state,
        r.cpf, r.birth_state, r.education_level, r.institution, r.course,
        r.current_period, r.expected_graduation, r.shirt_size, r.github, r.linkedin, r.website,
        r.pitch, r.achievement_1, r.achievement_2, r.top_project, r.top_project_role, r.top_project_link, r.extra_answer,
        r.status, r.consent_sponsors, r.consent_estudar, r.imported_from_fallback, r.created_at
      from hackathon_registrations r
      left join hackathon_teams t on t.id = r.team_id
      order by r.created_at asc
    `) as Record<string, unknown>[];

    return {
      teams: teamRows.map((row) => ({
        id: String(row.id),
        code: String(row.code),
        videoUrl: String(row.video_url),
        createdAt: new Date(String(row.created_at)).toISOString(),
      })),
      registrations: regRows.map((row) => ({
        id: String(row.id),
        email: String(row.email),
        role: String(row.role) as HackathonRole,
        teamId: row.team_id ? String(row.team_id) : null,
        teamCode: row.team_code ? String(row.team_code) : null,
        name: String(row.name),
        birthDate: String(row.birth_date),
        phone: String(row.phone),
        city: String(row.city),
        state: String(row.state),
        cpf: String(row.cpf),
        birthState: String(row.birth_state),
        educationLevel: String(row.education_level),
        institution: row.institution ? String(row.institution) : null,
        course: row.course ? String(row.course) : null,
        currentPeriod: row.current_period ? String(row.current_period) : null,
        expectedGraduation: row.expected_graduation ? String(row.expected_graduation) : null,
        shirtSize: String(row.shirt_size),
        github: row.github ? String(row.github) : null,
        linkedin: row.linkedin ? String(row.linkedin) : null,
        website: row.website ? String(row.website) : null,
        pitch: String(row.pitch),
        achievement1: String(row.achievement_1),
        achievement2: String(row.achievement_2),
        topProject: String(row.top_project),
        topProjectRole: String(row.top_project_role),
        topProjectLink: row.top_project_link ? String(row.top_project_link) : null,
        extraAnswer: row.extra_answer ? String(row.extra_answer) : null,
        status: String(row.status) as HackathonStatus,
        consentSponsors: Boolean(row.consent_sponsors),
        consentEstudar: Boolean(row.consent_estudar),
        importedFromFallback: Boolean(row.imported_from_fallback),
        createdAt: new Date(String(row.created_at)).toISOString(),
      })),
    };
  },
};

type MemoryTeam = {
  id: string;
  code: string;
  videoUrl: string;
  leaderRegistrationId?: string;
  createdAt: Date;
};

type MemoryRegistration = HackathonInsertInput & {
  id: string;
  teamId: string | null;
  status: HackathonStatus;
  createdAt: Date;
  confirmationSentAt?: Date;
};

function checkMockDbDown() {
  if (process.env.HACKATHON_MOCK_DB_DOWN === "1" || process.env.DAY1_MOCK_DB_DOWN === "1") {
    throw Object.assign(new Error("fetch failed"), { code: "ECONNREFUSED" });
  }
}

export function createMemoryHackathonRepository(): HackathonRepository & {
  teams: MemoryTeam[];
  registrations: MemoryRegistration[];
} {
  const teams: MemoryTeam[] = [];
  const registrations: MemoryRegistration[] = [];
  const resends = new Map<string, { count: number; startedAt: number }>();
  let seq = 0;

  const leaderOf = (team: MemoryTeam | undefined): string | undefined => {
    if (!team) return undefined;
    const leader = registrations.find((r) => r.teamId === team.id && r.role === "leader");
    return leader ? firstNameOf(leader.name) : undefined;
  };

  const findReplay = (email: string, submissionId?: string) => {
    if (!submissionId) return undefined;
    return registrations.find((r) => r.submissionId === submissionId && r.email === email);
  };

  return {
    teams,
    registrations,

    async findTeamByCode(code) {
      checkMockDbDown();
      const team = teams.find((t) => t.code === code);
      if (!team) return null;
      const members = registrations.filter((r) => r.teamId === team.id && r.role === "leader").concat(registrations.filter((r) => r.teamId === team.id && r.role !== "leader"));
      return {
        id: team.id,
        code: team.code,
        leaderFirstName: leaderOf(team) ?? "",
        memberFirstNames: members.map((m) => firstNameOf(m.name)),
        memberCount: members.length,
        maxMembers: HACKATHON_MAX_TEAM_SIZE,
        isFull: members.length >= HACKATHON_MAX_TEAM_SIZE,
      };
    },

    async insertLeader(input, codeGenerator = generateTeamCode) {
      checkMockDbDown();
      const replay = findReplay(input.email, input.submissionId);
      if (replay) {
        const team = teams.find((t) => t.id === replay.teamId);
        return { kind: "replayed", teamCode: team?.code, leaderFirstName: leaderOf(team) };
      }
      if (registrations.some((r) => r.email === input.email)) return { kind: "duplicate" };

      let code = codeGenerator();
      for (let i = 0; i < 6 && teams.some((t) => t.code === code); i++) {
        code = codeGenerator();
      }
      if (teams.some((t) => t.code === code)) {
        throw new Error("Could not generate a unique team code.");
      }

      seq += 1;
      const teamId = "mock-team-" + seq;
      const regId = "mock-reg-" + seq;
      const now = new Date();
      teams.push({
        id: teamId,
        code,
        videoUrl: input.videoUrl ?? "",
        leaderRegistrationId: regId,
        createdAt: now,
      });
      registrations.push({
        ...input,
        id: regId,
        teamId,
        status: "pending",
        createdAt: now,
      });
      return { kind: "inserted", teamCode: code, leaderFirstName: firstNameOf(input.name) };
    },

    async insertMember(input) {
      checkMockDbDown();
      const replay = findReplay(input.email, input.submissionId);
      if (replay) {
        const team = teams.find((t) => t.id === replay.teamId);
        return { kind: "replayed", teamCode: team?.code, leaderFirstName: leaderOf(team) };
      }
      const team = teams.find((t) => t.code === input.teamCode);
      if (!team) return { kind: "team_not_found" };
      if (registrations.some((r) => r.email === input.email)) return { kind: "duplicate" };
      const count = registrations.filter((r) => r.teamId === team.id).length;
      if (count >= HACKATHON_MAX_TEAM_SIZE) return { kind: "team_full", leaderFirstName: leaderOf(team) ?? "" };

      seq += 1;
      registrations.push({
        ...input,
        id: "mock-reg-" + seq,
        teamId: team.id,
        status: "pending",
        createdAt: new Date(),
      });
      return { kind: "inserted", teamCode: team.code, leaderFirstName: leaderOf(team) ?? "" };
    },

    async insertSolo(input) {
      checkMockDbDown();
      const replay = findReplay(input.email, input.submissionId);
      if (replay) return { kind: "replayed" };
      if (registrations.some((r) => r.email === input.email)) return { kind: "duplicate" };

      seq += 1;
      registrations.push({
        ...input,
        id: "mock-reg-" + seq,
        teamId: null,
        status: "pending",
        createdAt: new Date(),
      });
      return { kind: "inserted" };
    },

    async claimResend(email, now) {
      checkMockDbDown();
      const reg = registrations.find((r) => r.email === email);
      if (!reg) return null;
      const previous = resends.get(email);
      const active = previous && now.getTime() - previous.startedAt < HACKATHON_RESEND_WINDOW_MS;
      if (active && previous.count >= HACKATHON_RESEND_LIMIT) return null;
      resends.set(email, {
        count: active ? previous.count + 1 : 1,
        startedAt: active ? previous.startedAt : now.getTime(),
      });
      const team = reg.teamId ? teams.find((t) => t.id === reg.teamId) : undefined;
      return {
        email: reg.email,
        name: reg.name,
        role: reg.role,
        teamCode: team?.code,
        leaderFirstName: leaderOf(team),
        locale: reg.locale,
      };
    },

    async markConfirmationSent(email, at) {
      const reg = registrations.find((r) => r.email === email);
      if (reg) reg.confirmationSentAt = at;
    },

    async exportAll() {
      return {
        teams: teams.map((t) => ({
          id: t.id,
          code: t.code,
          videoUrl: t.videoUrl,
          createdAt: t.createdAt.toISOString(),
        })),
        registrations: registrations.map((r) => {
          const team = r.teamId ? teams.find((t) => t.id === r.teamId) : undefined;
          return {
            id: r.id,
            email: r.email,
            role: r.role,
            teamId: r.teamId,
            teamCode: team?.code ?? null,
            name: r.name,
            birthDate: r.birthDate,
            phone: r.phone,
            city: r.city,
            state: r.state,
            cpf: r.cpf,
            birthState: r.birthState,
            educationLevel: r.educationLevel,
            institution: r.institution ?? null,
            course: r.course ?? null,
            currentPeriod: r.currentPeriod ?? null,
            expectedGraduation: r.expectedGraduation ?? null,
            shirtSize: r.shirt,
            github: r.github ?? null,
            linkedin: r.linkedin ?? null,
            website: r.website ?? null,
            pitch: r.pitch,
            achievement1: r.achievement1,
            achievement2: r.achievement2,
            topProject: r.topProject,
            topProjectRole: r.topProjectRole,
            topProjectLink: r.topProjectLink ?? null,
            extraAnswer: r.extraAnswer ?? null,
            status: r.status,
            consentSponsors: r.consentSponsors,
            consentEstudar: r.consentEstudar,
            importedFromFallback: Boolean(r.importedFromFallback),
            createdAt: r.createdAt.toISOString(),
          };
        }),
      };
    },
  };
}

const globalStore = globalThis as typeof globalThis & { __htpHackathonMemory?: HackathonRepository };

export function getHackathonRepository(): HackathonRepository {
  if (isDay1MockMode()) {
    globalStore.__htpHackathonMemory ??= createMemoryHackathonRepository();
    return globalStore.__htpHackathonMemory;
  }
  return neonHackathonRepository;
}
