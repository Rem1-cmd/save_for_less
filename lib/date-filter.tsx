"use client";

export type DatePeriod = "today" | "week" | "month" | "year" | "all";

const DATE_PERIOD_OPTIONS: { value: DatePeriod; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "week", label: "This Week" },
  { value: "month", label: "This Month" },
  { value: "year", label: "This Year" },
  { value: "all", label: "All Time" },
];

export function matchesDatePeriod(
  iso: string | null,
  period: DatePeriod,
): boolean {
  if (period === "all") return true;
  if (!iso) return false;

  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;

  const now = new Date();

  if (period === "today") {
    return (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    );
  }

  if (period === "week") {
    const startOfWeek = new Date(now);
    startOfWeek.setHours(0, 0, 0, 0);
    startOfWeek.setDate(now.getDate() - now.getDay());
    return d >= startOfWeek;
  }

  if (period === "month") {
    return (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth()
    );
  }

  return d.getFullYear() === now.getFullYear();
}

export function DatePeriodFilter({
  value,
  onChange,
  options = DATE_PERIOD_OPTIONS,
}: {
  value: DatePeriod;
  onChange: (period: DatePeriod) => void;
  options?: { value: DatePeriod; label: string }[];
}) {
  return (
    <div
      role="group"
      aria-label="Filter by date range"
      className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-zinc-200 bg-zinc-50 p-1"
    >
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              active
                ? "bg-zinc-950 text-white shadow-2xs"
                : "text-zinc-600 hover:bg-white hover:text-zinc-950"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
