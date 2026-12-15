import { StyleSheet, Text, View } from "react-native";

import { Button } from "../components/Button";
import { colors, fonts, fontSizes, spacing } from "../constants/theme";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";

export default function ProfileScreen() {
  const { session } = useAuth();

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Profile</Text>
      <Text style={styles.text}>Signed in as {session?.user.email}</Text>
      <Button title="Log out" variant="secondary" onPress={() => supabase.auth.signOut()} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: spacing.lg,
    gap: spacing.md,
    backgroundColor: colors.background,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.xl,
    color: colors.text,
  },
  text: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.md,
    color: colors.textMuted,
  },
});
