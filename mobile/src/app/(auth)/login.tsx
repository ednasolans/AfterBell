import { type TranslationKey } from "@/lib/i18n/i18n";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Text, TextInput } from "react-native";
import { Link, useRouter } from "expo-router";

import LoadingButton from "@/components/LoadingButton";
import { useAuthStyles } from "@/features/auth/authStyles";
// Adjust the path to wherever your Supabase client lives.
import { supabase } from "@/lib/supabase";

function getLoginErrorKey(error: {
  message: string;
  code?: string;
}): TranslationKey {
  if (
    error.code === "invalid_credentials" ||
    /invalid login credentials/i.test(error.message)
  ) {
    return "incorrectEmailOrPassword";
  }
  if (
    error.code === "email_not_confirmed" ||
    /email not confirmed/i.test(error.message)
  ) {
    return "pleaseConfirmYourEmailBeforeLoggingIn";
  }
  if (error.code === "over_request_rate_limit") return "authTooManyAttempts";
  return "unexpectedError";
}

export default function LoginScreen() {
  const styles = useAuthStyles();
  const { t } = useTranslation();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<TranslationKey | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setError(null);

    if (!email.trim() || !password) {
      setError("enterYourEmailAndPassword");
      return;
    }

    setLoading(true);
    try {
      const { data, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (signInError) {
        setError(getLoginErrorKey(signInError));
        return;
      }

      // Decide the destination area from the account type.
      const { data: account, error: accountError } = await supabase
        .from("accounts")
        .select("account_type")
        .eq("id", data.user.id)
        .single();

      if (accountError || !account) {
        // Session exists but the account type is unknown: avoid a half-logged-in user.
        await supabase.auth.signOut();
        setError("accountLoadFailed");
        return;
      }

      // 'company' is assumed to be the provider account type.
      router.replace(
        account.account_type === "company"
          ? "/provider-home"
          : "/customer-home",
      );
    } catch {
      setError("unexpectedError");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Text style={styles.title}>{t("logIn")}</Text>

      <TextInput
        style={[styles.input, error && styles.inputError]}
        placeholder={t("email")}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />

      <TextInput
        style={[styles.input, error && styles.inputError]}
        placeholder={t("password")}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        textContentType="password"
        onSubmitEditing={handleLogin}
      />

      {error && <Text style={styles.error}>{t(error)}</Text>}

      <LoadingButton
        label={t("logIn")}
        onPress={handleLogin}
        loading={loading}
        style={styles.submit}
      />

      <Link href="/sign-up" style={styles.link}>
        {t("signUpLink")}
      </Link>
    </KeyboardAvoidingView>
  );
}
