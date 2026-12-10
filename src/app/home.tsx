import { StyleSheet, Text, View } from "react-native";

import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { colors, fonts, fontSizes, spacing } from "../constants/theme";

export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Hi Helin, where to next?</Text>
      <Button title="Browse local trips" />
      <Button title="Become a local" variant="secondary" />

      <Text style={styles.label}>YOUR NEXT TRIP</Text>
      <Card>
        <Text style={styles.cardTitle}>Istanbul · Dec 10 – 12</Text>
        <Text style={styles.cardText}>3 days · 11 stops</Text>
      </Card>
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
  label: {
    marginTop: spacing.md,
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
    letterSpacing: 1,
  },
  cardTitle: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.md,
    color: colors.text,
  },
  cardText: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.textMuted,
  },
});