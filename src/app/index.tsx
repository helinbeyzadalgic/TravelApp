import { Link } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { colors, fonts, fontSizes, spacing } from "../constants/theme";
import { supabase } from "../lib/supabase";

export default function Index() {
  const [connection, setConnection] = useState("Checking Supabase...");

  useEffect(() => {
    async function testConnection() {
      const { data, error } = await supabase.from("cities").select("name");

      if (error) {
        setConnection("Supabase error: " + error.message);
      } else {
        const names = data.map((city) => city.name).join(", ");
        setConnection("Supabase connected. Cities: " + names);
      }
    }

    testConnection();
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Test menu</Text>
      <Text style={styles.status}>{connection}</Text>
      <Link href="/login" style={styles.link}>Log in</Link>
      <Link href="/sign-up" style={styles.link}>Sign up</Link>
      <Link href="/home" style={styles.link}>Home</Link>
      <Link href="/plan" style={styles.link}>Plan a trip</Link>
      <Link href="/itinerary" style={styles.link}>Itinerary</Link>
      <Link href="/local-trips" style={styles.link}>Local trips</Link>
      <Link href="/host-trip" style={styles.link}>Host a trip</Link>
      <Link href="/chat" style={styles.link}>Chat</Link>
      <Link href="/profile" style={styles.link}>Profile</Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.xl,
    color: colors.text,
  },
  status: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.textMuted,
    textAlign: "center",
  },
  link: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.lg,
    color: colors.primary,
  },
});