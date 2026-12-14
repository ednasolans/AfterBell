// Average rating and number of reviews of an activity (activity_ratings)
export interface ActivityRating {
  averageRating: number;
  reviewCount: number;
}

// "4,3": one decimal, always with a comma, like the prices
export function formatRating(averageRating: number): string {
  return averageRating.toFixed(1).replace(".", ",");
}
