"use client";

import { useEffect } from "react";

import { day1SupportWhatsAppUrl } from "@/content/day1";
import { useCopy } from "@/lib/i18n/context";

/** Shown when a /register page fails to render. The digest helps find the error in the logs. */
export default function RegisterError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  const { t } = useCopy();
  const c = t.apply.day1;

  useEffect(() => {
    // Only the digest is logged in the browser console; no form data.
    console.error(JSON.stringify({ level: "error", event: "register.page_error", digest: error.digest }));
  }, [error]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-black px-6 text-white">
      <div className="flex w-full max-w-[560px] flex-col items-start gap-5 rounded-[28px] border-[1.5px] border-htp-blue p-8 sm:p-10">
        <h1 className="m-0 text-[clamp(28px,4vw,40px)] font-extrabold leading-tight tracking-[-0.02em]">
          {c.boundary.title}
        </h1>
        <p className="m-0 text-lg leading-relaxed text-[#aaa]">{c.boundary.body}</p>
        {error.digest ? (
          <p className="m-0 text-sm text-[#8a8a8a]">
            {c.errors.code} <span className="font-mono text-[#ccc]">{error.digest}</span>
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-5">
          <button
            type="button"
            onClick={() => unstable_retry()}
            className="inline-flex cursor-pointer items-center justify-center rounded-full bg-htp-blue px-8 py-4 text-base font-bold text-black"
          >
            {c.boundary.retry}
          </button>
          <a
            href={day1SupportWhatsAppUrl(c.errors.whatsappText + (error.digest ? " Código: " + error.digest : ""))}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[15px] font-semibold text-white underline decoration-htp-blue underline-offset-4"
          >
            {c.errors.whatsapp}
          </a>
        </div>
      </div>
    </main>
  );
}
