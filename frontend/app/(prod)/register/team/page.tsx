import type { Metadata } from "next";

import { RegisterHeading, RegisterShell } from "@/components/register/shell";
import { TeamForm } from "@/components/register/team-form";
import { fill } from "@/lib/fill";
import { getCopy } from "@/lib/i18n/server";
import { TEAM_MAX, TEAM_MIN } from "@/lib/register/schema";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getCopy();
  return { title: t.apply.team.metaTitle, alternates: { canonical: "/register/team" } };
}

export default async function TeamPage() {
  const { t } = await getCopy();
  const c = t.apply.team;

  return (
    <RegisterShell back="/register">
      <RegisterHeading eyebrow={c.eyebrow} light={c.headingLine1} strong={c.headingLine2} />

      <section className="flex flex-col gap-6">
        <p className="m-0 text-lg leading-relaxed text-[#ccc]">{fill(c.intro, { min: TEAM_MIN, max: TEAM_MAX })}</p>
        <ol className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2">
          {c.steps.map((step, i) => (
            <li key={step.title} className="flex flex-col gap-2 rounded-[20px] border-[1.5px] border-[#2a2a2a] p-5">
              <span className="text-[13px] font-bold uppercase tracking-[0.06em] text-htp-blue">0{i + 1}</span>
              <span className="text-lg font-extrabold">{step.title}</span>
              <span className="text-[15px] leading-relaxed text-[#aaa]">{fill(step.body, { min: TEAM_MIN, max: TEAM_MAX })}</span>
            </li>
          ))}
        </ol>
        <p className="m-0 border-l-2 border-htp-blue pl-4 text-[15px] leading-relaxed text-[#ccc]">{c.note}</p>
      </section>

      <hr className="m-0 border-0 border-t border-[#2a2a2a]" />

      <TeamForm />
    </RegisterShell>
  );
}
