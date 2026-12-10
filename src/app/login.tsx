import { StyleSheet, Text, View } from "react-native";

import { Button } from "../components/Button";
import { colors, fonts, fontSizes, spacing } from "../constants/theme";

export default function LoginScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Log in</Text>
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