"use client";

import { useEffect, useRef } from "react";

import { HIGH_SCHOOL_YEARS, isHighSchoolYear } from "@/lib/register/education";
import { useCopy } from "@/lib/i18n/context";

import { inputClass } from "./fields";

/** Shared by Day 1 and hackathon forms. */
export function HighSchoolYear({
  error,
  required,
  readSavedYear,
}: {
  error?: string;
  required?: boolean;
  /** Drafts are restored before this select is rendered. */
  readSavedYear?: () => string | undefined;
}) {
  const ref = useRef<HTMLSelectElement>(null);
  const saved = useRef(readSavedYear);
  useEffect(() => {
    const value = saved.current?.();
    if (ref.current && !ref.current.value && isHighSchoolYear(value) && value) ref.current.value = value;
  }, []);
  const { t } = useCopy();
  const c = t.apply.day1.fields;
  const labels = [c.schoolYear1, c.schoolYear2, c.schoolYear3];
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="f-currentPeriod" className="text-sm font-semibold text-white">
        {c.schoolYear}
      </label>
      <select
        ref={ref}
        id="f-currentPeriod"
        name="currentPeriod"
        defaultValue=""
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby="f-currentPeriod-msg"
        className={inputClass}
      >
        <option value="" disabled>
          {c.schoolYearPlaceholder}
        </option>
        {HIGH_SCHOOL_YEARS.map((year, index) => (
          <option key={year} value={year}>
            {labels[index]}
          </option>
        ))}
      </select>
      <p id="f-currentPeriod-msg" className="m-0 text-sm text-[#ff6b7a]">
        {error}
      </p>
    </div>
  );
}
