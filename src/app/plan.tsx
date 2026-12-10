import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { Chip } from "../components/Chip";
import { colors, fonts, fontSizes, spacing } from "../constants/theme";

const interests = ["History", "Local food", "Museums", "Coffee & Cafés", "Nightlife"];

export default function PlanScreen() {
  const [selected, setSelected] = useState<string[]>(["History"]);

  function toggle(interest: string) {
    if (selected.includes(interest)) {
      setSelected(selected.filter((item) => item !== interest));
    } else {
      setSelected([...selected, interest]);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Plan your trip.</Text>
      <Text style={styles.label}>INTERESTS</Text>
      <View style={styles.chips}>
        {interests.map((interest) => (
          <Chip
            key={interest}
            label={interest}
            selected={selected.includes(interest)}
            onPress={() => toggle(interest)}
          />
        ))}
      </View>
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
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
    letterSpacing: 1,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
});