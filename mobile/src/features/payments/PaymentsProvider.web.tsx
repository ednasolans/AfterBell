import { type ReactElement } from "react";

// Stripe React Native does not run on the web: there is nothing to set up
export function PaymentsProvider({
  children,
}: Readonly<{ children: ReactElement | ReactElement[] }>) {
  return <>{children}</>;
}
