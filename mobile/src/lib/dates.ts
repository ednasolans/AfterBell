import { i18n, tr } from "@/lib/i18n/i18n";
// Dates are stored as "YYYY-MM-DD", without a time or a time zone. Do not use
// toISOString(): it converts to UTC, so in Spain a date picked at midnight
// would be saved as the day before.
export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function fromIsoDate(isoDate: string): Date {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day);
}

// "5 Jan 2027", in the app language unless a locale is given
export function formatDate(isoDate: string, locale?: string): string {
  return fromIsoDate(isoDate).toLocaleDateString(
    locale ?? i18n.resolvedLanguage,
    {
      day: "numeric",
      month: "short",
      year: "numeric",
    },
  );
}

export function formatDateRange(
  startDate: string | null,
  endDate: string | null,
): string | null {
  if (startDate && startDate === endDate) {
    return formatDate(startDate);
  }
  if (startDate && endDate) {
    return `${formatDate(startDate)} – ${formatDate(endDate)}`;
  }
  if (startDate) return tr("fromDate", { date: formatDate(startDate) });
  if (endDate) return tr("untilDate", { date: formatDate(endDate) });
  return null;
}
