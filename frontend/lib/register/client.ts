import { TEAM_MAX, TEAM_MIN, type ApplicationInput, type TeamInput } from "@/lib/register/schema";

/**
 * The browser side of the registration API. The routes do not exist yet; the
 * backend must implement:
 *
 *   POST /api/register/team                    TeamInput        -> 201 { code, leaderToken }
 *   GET  /api/register/team/:code                               -> 200 TeamSummary (404 unknown)
 *   POST /api/register                         ApplicationInput -> 201 (409 already in, 410 team full or sent)
 *   POST /api/register/team/:code/submit       { video }        -> 200 (header x-leader-token; 403 wrong token,
 *                                                                   422 outside TEAM_MIN..TEAM_MAX)
 *
 * `code` goes in the invite link everyone uses. `leaderToken` goes only in the
 * leader's panel link: it is the one thing that proves who the leader is.
 *
 * shortcut: in `next dev` with NEXT_PUBLIC_REGISTER_MOCK=1 these answer from
 * localStorage so the flow can be clicked through; delete once the API ships.
 */

export type TeamSummary = {
  leaderName: string;
  /** First names only, so a shared invite link doesn't leak anyone's details. */
  members: string[];
  submitted: boolean;
};

export class ApiError extends Error {
  constructor(public status: number | undefined) {
    super(`register api ${status ?? "network"}`);
  }
}

const MOCK = process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_REGISTER_MOCK === "1";

async function call<T>(path: string, init?: RequestInit & { token?: string }): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.token ? { "x-leader-token": init.token } : {}) },
    });
  } catch {
    throw new ApiError(undefined);
  }
  if (!response.ok) throw new ApiError(response.status);
  return response.headers.get("content-type")?.includes("json") ? response.json() : (undefined as T);
}

type MockTeam = TeamSummary & { leaderToken: string; emails: string[] };
const mockKey = (code: string) => `htp-mock-team-${code}`;
const mockRead = (code: string): MockTeam => {
  const saved = localStorage.getItem(mockKey(code));
  if (!saved) throw new ApiError(404);
  return JSON.parse(saved);
};
const mockWrite = (code: string, team: MockTeam) => localStorage.setItem(mockKey(code), JSON.stringify(team));
const randomId = () => Math.random().toString(36).slice(2, 10);

export async function createTeam(input: TeamInput): Promise<{ code: string; leaderToken: string }> {
  if (MOCK) {
    const code = randomId();
    const leaderToken = randomId() + randomId();
    mockWrite(code, { leaderName: input.leaderName, members: [], submitted: false, leaderToken, emails: [] });
    return { code, leaderToken };
  }
  return call("/api/register/team", { method: "POST", body: JSON.stringify(input) });
}

export async function getTeam(code: string): Promise<TeamSummary> {
  if (MOCK) {
    const { leaderName, members, submitted } = mockRead(code);
    return { leaderName, members, submitted };
  }
  return call(`/api/register/team/${encodeURIComponent(code)}`);
}

export async function submitApplication(input: ApplicationInput): Promise<void> {
  if (MOCK) {
    const team = mockRead(input.teamCode);
    const email = input.email.trim().toLowerCase();
    if (team.emails.includes(email)) throw new ApiError(409);
    if (team.submitted || team.members.length >= TEAM_MAX) throw new ApiError(410);
    mockWrite(input.teamCode, { ...team, emails: [...team.emails, email], members: [...team.members, input.name.trim().split(" ")[0]] });
    return;
  }
  return call("/api/register", { method: "POST", body: JSON.stringify(input) });
}

export async function submitTeam(code: string, token: string, video: string): Promise<void> {
  if (MOCK) {
    const team = mockRead(code);
    if (team.leaderToken !== token) throw new ApiError(403);
    if (team.members.length < TEAM_MIN || team.members.length > TEAM_MAX) throw new ApiError(422);
    mockWrite(code, { ...team, submitted: true });
    return;
  }
  return call(`/api/register/team/${encodeURIComponent(code)}/submit`, {
    method: "POST",
    body: JSON.stringify({ video }),
    token,
  });
}
