import type { Metadata } from "next";
import Link from "next/link";

import { Day1Form } from "@/components/register/day1-form";
import { RegisterHeading, RegisterShell } from "@/components/register/shell";
import { getCopy } from "@/lib/i18n/server";
import { getDay1Closing, isDay1Closed } from "@/lib/register/day1-closing";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getCopy();
  return {
    title: t.apply.day1.metaTitle,
    description: t.apply.day1.metaDescription,
    alternates: { canonical: "/register/day1" },
  };
}

// Evaluate the closing time on every request.
export const dynamic = "force-dynamic";

export default async function Day1Page() {
  const { t } = await getCopy();
  const c = t.apply.day1;
  const closing = getDay1Closing();
  const closed = isDay1Closed(new Date(), closing);

  return (
    <RegisterShell back="/register">
      <RegisterHeading eyebrow={c.eyebrow} light={c.headingLine1} strong={c.headingLine2} />

      <section className="flex flex-col gap-4">
        <p className="m-0 border-l-2 border-htp-blue pl-4 text-[15px] leading-relaxed text-[#ccc]">{c.warning}</p>
        {closed ? null : <p className="m-0 text-lg leading-relaxed text-[#aaa]">{c.intro}</p>}
      </section>

      <Day1Form closesAt={closing.toISOString()} initiallyClosed={closed} />

      <p className="m-0 text-[15px] text-[#8a8a8a]">
        <Link href="/register/team" className="font-semibold text-white underline decoration-htp-blue underline-offset-4">
          {c.hackathonLink}
        </Link>
      </p>
    </RegisterShell>
  );
}
