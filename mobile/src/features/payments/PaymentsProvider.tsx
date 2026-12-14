import { StripeProvider } from "@stripe/stripe-react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Linking from "expo-linking";
import { type ReactElement } from "react";

import { STRIPE_PUBLISHABLE_KEY } from "./paymentSheet";

// Expo Go opens links with its own scheme ("exp://…/--/"), a build with
// "afterbell://"
const urlScheme =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient
    ? Linking.createURL("/--/")
    : Linking.createURL("");

// Sets up Stripe for the PaymentSheet. Without a publishable key the app
// still works, and paying shows an error.
export function PaymentsProvider({
  children,
}: Readonly<{ children: ReactElement | ReactElement[] }>) {
  if (!STRIPE_PUBLISHABLE_KEY) {
    return <>{children}</>;
  }
  return (
    <StripeProvider
      publishableKey={STRIPE_PUBLISHABLE_KEY}
      urlScheme={urlScheme}
    >
      {children}
    </StripeProvider>
  );
}
