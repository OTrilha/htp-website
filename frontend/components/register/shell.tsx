import Link from "next/link";

import styles from "@/components/home/home.module.css";
import { getCopy } from "@/lib/i18n/server";

/** The black page every /register screen sits on: a back link and the content, centred when it is short. */
export async function RegisterShell({
  back = "/",
  wide = false,
  children,
}: {
  back?: string;
  /** The track list spreads wider than the forms. */
  wide?: boolean;
  children: React.ReactNode;
}) {
  const width = wide ? "max-w-[1100px]" : "max-w-[860px]";
  const { t } = await getCopy();

  return (
    <main className={`relative flex min-h-dvh flex-col justify-center pb-[12vh] pt-28 ${styles.page}`}>
      <Link
        href={back}
        className={`${styles.wrap} absolute inset-x-0 top-10 flex ${width} items-center gap-2 text-[15px] font-semibold text-[#8a8a8a] transition-colors hover:text-white hover:opacity-100`}
      >
        {t.apply.back}
      </Link>
      <div className={`${styles.wrap} flex ${width} flex-col gap-14`}>{children}</div>
    </main>
  );
}

export function RegisterHeading({ eyebrow, light, strong }: { eyebrow?: string; light: string; strong: string }) {
  return (
    <div className="flex flex-col gap-6">
      {eyebrow ? <p className={`${styles.boxLabel} !bg-htp-blue !text-black`}>{eyebrow}</p> : null}
      <h1 className={`${styles.gesture} !text-[clamp(44px,5.4vw,80px)]`}>
        <span>{light}</span> <strong>{strong}</strong>
      </h1>
    </div>
  );
}
