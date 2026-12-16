import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { colors, fonts, fontSizes, radius, spacing } from "../constants/theme";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";

type NextTrip = {
  start_date: string;
  end_date: string;
  cities: { name: string } | null;
};

// "2026-12-10" -> "Dec 10"
function shortDate(date: string) {
  return new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function HomeScreen() {
  const { profile } = useAuth();
  const firstName = profile?.full_name?.split(" ")[0] ?? "there";

  const [city, setCity] = useState("Istanbul");
  const [nextTrip, setNextTrip] = useState<NextTrip | null>(null);

  // Load the open city and the user's next trip from Supabase
  useEffect(() => {
    async function load() {
      const { data: cityRow } = await supabase
        .from("cities")
        .select("name")
        .eq("is_open", true)
        .limit(1)
        .single();
      if (cityRow) {
        setCity(cityRow.name);
      }

      const today = new Date().toISOString().slice(0, 10);
      const { data: tripRow } = await supabase
        .from("trips")
        .select("start_date, end_date, cities(name)")
        .gte("end_date", today)
        .order("start_date")
        .limit(1)
        .maybeSingle();
      setNextTrip(tripRow as NextTrip | null);
    }
    load();
  }, []);

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <Text style={styles.greeting}>Hi {firstName}, where to next?</Text>

        <Pressable style={styles.search} onPress={() => router.push("/plan")}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <Text style={styles.searchText}>Plan a trip in…</Text>
          <View style={styles.cityPill}>
            <Text style={styles.cityPillText}>{city}</Text>
            <Ionicons name="chevron-down" size={14} color={colors.onPrimary} />
          </View>
        </Pressable>

        <View style={styles.heroBottom}>
          <Text style={styles.openLabel}>NOW OPEN IN</Text>
          <Text style={styles.cityName}>{city}</Text>
          <Text style={styles.soon}>More cities coming soon.</Text>
          <Button title="Browse local trips" onPress={() => router.push("/local-trips")} />
          <Button
            title="+ Become a local"
            variant="secondary"
            onPress={() => router.push("/host-trip")}
          />
        </View>
      </View>

      <Text style={styles.label}>YOUR NEXT TRIP</Text>
      {nextTrip ? (
        <Card>
          <Text style={styles.cardTitle}>
            {nextTrip.cities?.name} · {shortDate(nextTrip.start_date)} –{" "}
            {shortDate(nextTrip.end_date)}
          </Text>
        </Card>
      ) : (
        <Card>
          <Text style={styles.cardTitle}>No trips yet</Text>
          <Text style={styles.cardText}>Plan your first trip and it will show up here.</Text>
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.md,
    gap: spacing.md,
  },
  hero: {
    backgroundColor: colors.text,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.md,
  },
  greeting: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.lg,
    color: colors.onPrimary,
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingLeft: spacing.md,
    padding: spacing.xs,
  },
  searchText: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.textMuted,
  },
  cityPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    backgroundColor: colors.text,
    borderRadius: radius.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  cityPillText: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.sm,
    color: colors.onPrimary,
  },
  heroBottom: {
    marginTop: 120,
    gap: spacing.sm,
  },
  openLabel: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.xs,
    color: colors.onPrimary,
    letterSpacing: 1,
  },
  cityName: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.xxl,
    color: colors.onPrimary,
  },
  soon: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.border,
    marginBottom: spacing.sm,
  },
  label: {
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
