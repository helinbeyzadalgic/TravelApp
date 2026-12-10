import { StyleSheet, Text, View } from "react-native";

import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { colors, fonts, fontSizes, spacing } from "../constants/theme";

export default function LoginScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Travel like a local.</Text>
      <Input
        label="Email"
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <Input label="Password" placeholder="Password" secureTextEntry />
      <Button title="Log in" />
      <Button title="Create an account" variant="secondary" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    padding: spacing.lg,
    gap: spacing.md,
    backgroundColor: colors.background,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.xxl,
    color: colors.text,
  },
});