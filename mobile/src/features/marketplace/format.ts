import { formatAmount } from "@/lib/price";

// "12 €", "9,50 €", or "Free" for items given away
export function formatItemPrice(price: number): string {
  return price === 0 ? "Free" : `${formatAmount(price)} €`;
}
