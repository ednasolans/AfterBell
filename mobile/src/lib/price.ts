import { tr, type TranslationKey } from "@/lib/i18n/i18n";
export const PRICE_PERIODS = [
  "per_hour",
  "per_day",
  "per_week",
  "per_month",
  "per_term",
  "per_year",
] as const;

export type PricePeriod = (typeof PRICE_PERIODS)[number];

export const PRICE_PERIOD_LABEL_KEYS: Record<PricePeriod, TranslationKey> = {
  per_hour: "perHour",
  per_day: "perDay",
  per_week: "perWeek",
  per_month: "perMonth",
  per_term: "perTerm",
  per_year: "perYear",
};

// Digits, optionally followed by a decimal separator (dot or comma) and up to 2 decimals
const PRICE_PATTERN = /^-?\d+([.,]\d{1,2})?$/;

// Converts the text typed by the user into a price, or null if it is empty or not a number
export function parsePrice(text: string): number | null {
  const trimmed = text.trim();
  if (!PRICE_PATTERN.test(trimmed)) {
    return null;
  }
  return Number(trimmed.replace(",", "."));
}

// "30", "9,50": no decimals when they are zero
export function formatAmount(price: number): string {
  return Number.isInteger(price)
    ? String(price)
    : price.toFixed(2).replace(".", ",");
}

// "30 € per month"
export function formatPrice(price: number, period: PricePeriod): string {
  return `${formatAmount(price)} € ${tr(PRICE_PERIOD_LABEL_KEYS[period]).toLowerCase()}`;
}
