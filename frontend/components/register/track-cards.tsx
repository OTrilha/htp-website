"use client";

import Link from "next/link";
import { useCopy } from "@/lib/i18n/context";

const rowClass =
  "group grid grid-cols-1 gap-x-8 gap-y-2 border-b border-[#2a2a2a] py-8 text-inherit no-underline transition-colors hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-htp-blue sm:grid-cols-[10rem_minmax(0,1fr)_15rem] sm:items-center";

/** The two ways in, as a ruled list: the Day 1 form on the site, or the hackathon through a team. */
export function TrackCards() {
  const { t } = useCopy();
  const { open, hackathon } = t.apply.tracks;

  const row = (card: Omit<typeof open, "note"> & { note?: string }) => (
    <>
      <span className="text-lg font-bold tracking-[-0.01em] text-htp-blue">{card.date}</span>
      <span className="flex flex-col gap-2">
        <span className="text-[clamp(26px,2.6vw,34px)] font-extrabold leading-none tracking-[-0.02em] transition-colors group-hover:text-htp-blue">
          {card.title}
        </span>
        <span className="text-base leading-relaxed text-[#8a8a8a]">{card.body}</span>
        {card.note ? <span className="text-sm leading-relaxed text-[#aaa]">{card.note}</span> : null}
      </span>
      <span className="mt-2 flex items-center gap-6 text-base font-semibold sm:mt-0 sm:justify-end sm:whitespace-nowrap">
        {card.tag}
        <span aria-hidden="true" className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-htp-blue">
          ↗
        </span>
      </span>
    </>
  );

  return (
    <nav aria-label={t.apply.trackLegend} className="border-t border-[#2a2a2a]">
      <Link href="/register/open-day" className={rowClass}>
        {row(open)}
      </Link>
      <Link href="/register/team" className={rowClass}>
        {row(hackathon)}
      </Link>
    </nav>
  );
}
