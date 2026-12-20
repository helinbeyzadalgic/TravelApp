import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { TripMap } from "../components/TripMap";
import { colors, fonts, fontSizes, radius, spacing } from "../constants/theme";
import { supabase } from "../lib/supabase";

type Trip = {
  id: number;
  title: string | null;
  start_date: string;
  interests: string[];
};

type Stop = {
  id: number;
  day: number;
  position: number;
  name: string;
  description: string | null;
  category: string | null;
  start_time: string | null; // "09:30:00"
  duration_minutes: number | null;
  latitude: number | null;
  longitude: number | null;
};

// "2026-12-20" + 1 day -> "Mon"
function weekdayOf(startDate: string, day: number) {
  const date = new Date(`${startDate}T12:00:00`);
  date.setDate(date.getDate() + day - 1);
  return date.toLocaleDateString("en-US", { weekday: "short" });
}

// Open walking directions to a stop in the phone's own map app
function openDirections(stop: Stop) {
  if (stop.latitude === null || stop.longitude === null) return;
  const destination = `${stop.latitude},${stop.longitude}`;
  const url =
    Platform.OS === "ios"
      ? `https://maps.apple.com/?daddr=${destination}&dirflg=w`
      : `https://www.google.com/maps/dir/?api=1&destination=${destination}&travelmode=walking`;
  Linking.openURL(url);
}

export default function ItineraryScreen() {
  // The Plan screen sends the new trip's id. Without it we show the latest trip.
  const { tripId } = useLocalSearchParams<{ tripId?: string }>();

  const [trip, setTrip] = useState<Trip | null>(null);
  const [stops, setStops] = useState<Stop[]>([]);
  const [selectedDay, setSelectedDay] = useState(1);
  const [focusedStopId, setFocusedStopId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function load() {
      let query = supabase.from("trips").select("id, title, start_date, interests");
      query = tripId
        ? query.eq("id", Number(tripId))
        : query.order("created_at", { ascending: false }).limit(1);
      const { data: tripRow } = await query.maybeSingle();

      if (tripRow) {
        const { data: stopRows } = await supabase
          .from("trip_stops")
          .select(
            "id, day, position, name, description, category, start_time, duration_minutes, latitude, longitude",
          )
          .eq("trip_id", tripRow.id)
          .order("day")
          .order("position");
        setStops(stopRows ?? []);
      }
      setTrip(tripRow);
      setSelectedDay(1);
      setIsLoading(false);
    }
    load();
  }, [tripId]);

  if (isLoading) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>Loading your trip…</Text>
      </View>
    );
  }

  if (trip === null) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>No trips yet. Plan one first.</Text>
      </View>
    );
  }

  // [1, 2, 3] for a 3-day trip
  const dayNumbers = [...new Set(stops.map((stop) => stop.day))];
  const dayStops = stops.filter((stop) => stop.day === selectedDay);

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <View style={styles.titleBlock}>
        <Text style={styles.title}>{trip.title}</Text>
        <Text style={styles.muted}>{trip.interests.join(" · ")}</Text>
      </View>

      <View style={styles.tabs}>
        {dayNumbers.map((day) => (
          <Pressable
            key={day}
            onPress={() => {
              setSelectedDay(day);
              setFocusedStopId(null);
            }}
            style={[styles.tab, selectedDay === day && styles.tabSelected]}
          >
            <Text style={[styles.tabText, selectedDay === day && styles.tabTextSelected]}>
              Day {day} · {weekdayOf(trip.start_date, day)}
            </Text>
          </Pressable>
        ))}
      </View>

      <TripMap stops={dayStops} focusedStopId={focusedStopId} />

      <View style={styles.labelRow}>
        <Text style={styles.label}>DAY {selectedDay}</Text>
        <Text style={styles.label}>{dayStops.length} stops</Text>
      </View>

      {dayStops.map((stop) => (
        <Pressable
          key={stop.id}
          onPress={() => setFocusedStopId(stop.id)}
          style={[styles.stop, focusedStopId === stop.id && styles.stopFocused]}
        >
          <Text style={styles.time}>{stop.start_time?.slice(0, 5)}</Text>
          <View style={styles.stopText}>
            <Text style={styles.stopName}>
              {stop.position}. {stop.name}
            </Text>
            <Text style={styles.muted}>
              {stop.duration_minutes} min · {stop.category}
            </Text>
            {stop.description && <Text style={styles.description}>{stop.description}</Text>}
          </View>
          <Pressable onPress={() => openDirections(stop)} hitSlop={8}>
            <Ionicons name="navigate-outline" size={22} color={colors.primary} />
          </Pressable>
        </Pressable>
      ))}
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
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
  titleBlock: {
    alignItems: "center",
    gap: spacing.xs,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.lg,
    color: colors.text,
  },
  muted: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.textMuted,
  },
  tabs: {
    flexDirection: "row",
    backgroundColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.xs,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
  },
  tabSelected: {
    backgroundColor: colors.text,
  },
  tabText: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.textMuted,
  },
  tabTextSelected: {
    fontFamily: fonts.semiBold,
    color: colors.onPrimary,
  },
  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  label: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
    letterSpacing: 1,
  },
  stop: {
    flexDirection: "row",
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  stopFocused: {
    backgroundColor: colors.surface,
  },
  time: {
    width: 56,
    fontFamily: fonts.bold,
    fontSize: fontSizes.md,
    color: colors.text,
  },
  stopText: {
    flex: 1,
    gap: 2,
  },
  stopName: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.md,
    color: colors.text,
  },
  description: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.text,
    marginTop: spacing.xs,
  },
});
