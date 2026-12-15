import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";

import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { colors, fonts, fontSizes, spacing } from "../constants/theme";
import { supabase } from "../lib/supabase";

export default function SignUpScreen() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  async function handleSignUp() {
    if (isLoading) {
      return;
    }
    if (fullName.trim() === "" || email.trim() === "" || password === "") {
      setErrorMessage("Please fill in all fields.");
      return;
    }

    setIsLoading(true);
    setErrorMessage("");

    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: fullName.trim() },
      },
    });

    if (error) {
      setErrorMessage(error.message);
    }
    setIsLoading(false);
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title}>Create your account.</Text>
      <Text style={styles.subtitle}>
        One account for everyone. Plan trips as a traveller, or become a local any time from
        Home.
      </Text>

      <Input label="Full name" placeholder="Helin Dalgıç" value={fullName} onChangeText={setFullName} />
      <Input
        label="Email"
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        value={email}
        onChangeText={setEmail}
      />
      <Input
        label="Password"
        placeholder="At least 8 characters"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      {errorMessage !== "" && <Text style={styles.error}>{errorMessage}</Text>}

      <Button title={isLoading ? "Creating account..." : "Create account"} onPress={handleSignUp} />

      <Pressable onPress={() => router.back()}>
        <Text style={styles.footer}>
          Already have an account? <Text style={styles.footerLink}>Log in</Text>
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    padding: spacing.lg,
    paddingTop: spacing.xl * 2,
    gap: spacing.md,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.xl,
    color: colors.text,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.textMuted,
  },
  error: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.primary,
  },
  footer: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.textMuted,
    textAlign: "center",
  },
  footerLink: {
    fontFamily: fonts.semiBold,
    color: colors.primary,
  },
});
