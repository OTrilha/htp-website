"use client";

import Link from "next/link";

import { siteConfig } from "@/content/site";
import { useCopy } from "@/lib/i18n/context";

const rowClass =
  "group grid grid-cols-1 gap-x-8 gap-y-2 border-b border-[#2a2a2a] py-8 text-inherit no-underline transition-colors hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-htp-blue sm:grid-cols-[10rem_minmax(0,1fr)_12rem] sm:items-center";

/** The two ways in, as a ruled list: day 1 on Luma, or the hackathon through a team. */
export function TrackCards() {
  const { t } = useCopy();
  const { open, hackathon } = t.apply.tracks;

  const row = (card: typeof open) => (
    <>
      <span className="text-lg font-bold tracking-[-0.01em] text-htp-blue">{card.date}</span>
      <span className="flex flex-col gap-2">
        <span className="text-[clamp(26px,2.6vw,34px)] font-extrabold leading-none tracking-[-0.02em] transition-colors group-hover:text-htp-blue">
          {card.title}
        </span>
        <span className="text-base leading-relaxed text-[#8a8a8a]">{card.body}</span>
      </span>
      <span className="mt-2 flex items-center gap-6 text-base font-semibold sm:mt-0 sm:justify-end">
        {card.tag}
        <span aria-hidden="true" className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-htp-blue">
          ↗
        </span>
      </span>
    </>
  );

  return (
    <nav aria-label={t.apply.trackLegend} className="border-t border-[#2a2a2a]">
      <a href={siteConfig.links.openDayRegistration} target="_blank" rel="noopener noreferrer" className={rowClass}>
        {row(open)}
      </a>
      <Link href="/register/team" className={rowClass}>
        {row(hackathon)}
      </Link>
    </nav>
  );
}
