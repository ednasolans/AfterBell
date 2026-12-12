import { Stack } from "expo-router";
import { QueryClientProvider } from "@tanstack/react-query";

import AuthGate from "@/features/auth/AuthGate";
import { AuthProvider, useAccount } from "@/features/auth/useAccount";
import { PaymentsProvider } from "@/features/payments/PaymentsProvider";
import { useCategories } from "@/lib/useCategories";
import { CategoryCatalogue } from "@/lib/useCategoryLabels";
import { queryClient } from "@/lib/queryClient";

import { AppLanguage } from "@/lib/i18n/AppLanguage";
import { LANGUAGE_PREFERENCE_KEY } from "@/lib/i18n/language";
import { type ReactNode } from "react";

function SessionLanguage({ children }: Readonly<{ children: ReactNode }>) {
  const { session } = useAccount();
  const { data: categories } = useCategories(Boolean(session));
  return (
    <AppLanguage
      preference={session?.user.user_metadata?.[LANGUAGE_PREFERENCE_KEY]}
    >
      <CategoryCatalogue.Provider value={session ? categories : undefined}>
        {children}
      </CategoryCatalogue.Provider>
    </AppLanguage>
  );
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <PaymentsProvider>
        <AuthProvider>
          <SessionLanguage>
            <AuthGate>
              <Stack>
                <Stack.Screen name="index" options={{ headerShown: false }} />
                <Stack.Screen name="(auth)" options={{ headerShown: false }} />
                <Stack.Screen
                  name="(customer)"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="(provider)"
                  options={{ headerShown: false }}
                />
              </Stack>
            </AuthGate>
          </SessionLanguage>
        </AuthProvider>
      </PaymentsProvider>
    </QueryClientProvider>
  );
}
