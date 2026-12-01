import { Stack } from "expo-router";
import { QueryClientProvider } from "@tanstack/react-query";

import AuthGate from "@/features/auth/AuthGate";
import { AuthProvider, useAccount } from "@/features/auth/useAccount";
import { queryClient } from "@/lib/queryClient";

import { AppLanguage } from "@/lib/i18n/AppLanguage";
import { LANGUAGE_PREFERENCE_KEY } from "@/lib/i18n/language";
import { type ReactNode } from "react";

function SessionLanguage({ children }: Readonly<{ children: ReactNode }>) {
  const { session } = useAccount();
  return (
    <AppLanguage
      preference={session?.user.user_metadata?.[LANGUAGE_PREFERENCE_KEY]}
    >
      {children}
    </AppLanguage>
  );
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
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
    </QueryClientProvider>
  );
}
