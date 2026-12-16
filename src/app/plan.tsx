import Ionicons from "@expo/vector-icons/Ionicons";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Button } from "../components/Button";
import { Chip } from "../components/Chip";
import { colors, fonts, fontSizes, radius, spacing } from "../constants/theme";
import { useAuth } from "../lib/auth";
import { INTERESTS } from "../lib/profile";
import { supabase } from "../lib/supabase";

const MAX_DAYS = 5;
const PACES = ["relaxed", "balanced", "packed"] as const;
type Pace = (typeof PACES)[number];

// One generated stop, as the Edge Function sends it
type GeneratedStop = {
  name: string;
  description: string;
  category: string;
  start_time: string;
  duration_minutes: number;
  latitude: number;
  longitude: number;
};
type GeneratedDay = { day: number; title: string; stops: GeneratedStop[] };

// ---- Small date helpers (we keep dates as "YYYY-MM-DD" text) ----
function toDateText(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}
function addDays(date: Date, days: number) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}
function daysBetween(start: Date, end: Date) {
  return Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
}
function shortDate(date: Date) {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
function weekday(date: Date) {
  return date.toLocaleDateString("en-US", { weekday: "long" });
}

export default function PlanScreen() {
  const { profile } = useAuth();

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [city, setCity] = useState<{ id: number; name: string } | null>(null);
  const [arrive, setArrive] = useState(addDays(today, 1));
  const [leave, setLeave] = useState(addDays(today, 3));
  // Start with the interests from the user's profile
  const [interests, setInterests] = useState<string[]>(profile?.interests ?? []);
  const [pace, setPace] = useState<Pace>("balanced");
  const [isGenerating, setIsGenerating] = useState(false);
  const [message, setMessage] = useState("");

  const dayCount = daysBetween(arrive, leave) + 1;

  // Load the open city (Istanbul) from Supabase
  useEffect(() => {
    supabase
      .from("cities")
      .select("id, name")
      .eq("is_open", true)
      .limit(1)
      .single()
      .then(({ data }) => setCity(data));
  }, []);

  // Move a date one day forward or back, keeping the trip valid
  function changeArrive(step: number) {
    const next = addDays(arrive, step);
    if (next < today) return;
    setArrive(next);
    if (leave < next) setLeave(next);
    if (daysBetween(next, leave) + 1 > MAX_DAYS) setLeave(addDays(next, MAX_DAYS - 1));
  }
  function changeLeave(step: number) {
    const next = addDays(leave, step);
    if (next < arrive) return;
    if (daysBetween(arrive, next) + 1 > MAX_DAYS) return;
    setLeave(next);
  }

  function toggleInterest(interest: string) {
    if (interests.includes(interest)) {
      setInterests(interests.filter((item) => item !== interest));
    } else {
      setInterests([...interests, interest]);
    }
  }

  async function handleGenerate() {
    if (isGenerating || city === null) return;
    if (interests.length === 0) {
      setMessage("Pick at least one interest.");
      return;
    }
    setIsGenerating(true);
    setMessage("");

    // 1. Ask our Edge Function (and so Gemini) for a plan
    const { data, error } = await supabase.functions.invoke("generate-itinerary", {
      body: {
        city: city.name,
        startDate: toDateText(arrive),
        endDate: toDateText(leave),
        interests,
        pace,
      },
    });

    if (error) {
      let text = error.message;
      if (error instanceof FunctionsHttpError) {
        const details = await error.context.json();
        text = details.error ?? text;
      }
      setMessage(text);
      setIsGenerating(false);
      return;
    }

    const days: GeneratedDay[] = data.days;

    // 2. Save the trip itself
    const { data: trip, error: tripError } = await supabase
      .from("trips")
      .insert({
        city_id: city.id,
        title: `${city.name} · ${shortDate(arrive)} – ${shortDate(leave)}`,
        start_date: toDateText(arrive),
        end_date: toDateText(leave),
        interests,
        pace,
      })
      .select("id")
      .single();

    if (tripError) {
      setMessage(tripError.message);
      setIsGenerating(false);
      return;
    }

    // 3. Save every stop of every day
    const stops = days.flatMap((day) =>
      day.stops.map((stop, index) => ({
        trip_id: trip.id,
        day: day.day,
        position: index + 1,
        name: stop.name,
        description: stop.description,
        category: stop.category,
        start_time: stop.start_time,
        duration_minutes: stop.duration_minutes,
        latitude: stop.latitude,
        longitude: stop.longitude,
      })),
    );
    const { error: stopsError } = await supabase.from("trip_stops").insert(stops);

    setIsGenerating(false);
    if (stopsError) {
      setMessage(stopsError.message);
      return;
    }

    // 4. Show the new trip
    router.push({ pathname: "/itinerary", params: { tripId: String(trip.id) } });
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={styles.kicker}>NEW TRIP</Text>
      <Text style={styles.title}>Plan your trip.</Text>

      <Text style={styles.label}>CITY</Text>
      <View style={styles.cityRow}>
        <View style={styles.cityPill}>
          <Ionicons name="location-outline" size={16} color={colors.onPrimary} />
          <Text style={styles.cityPillText}>{city?.name ?? "…"}</Text>
        </View>
        <Text style={styles.muted}>More cities coming soon</Text>
      </View>

      <View style={styles.dates}>
        <DateBox
          label="ARRIVE"
          date={arrive}
          onMinus={() => changeArrive(-1)}
          onPlus={() => changeArrive(1)}
        />
        <View style={styles.divider} />
        <DateBox
          label="LEAVE"
          date={leave}
          onMinus={() => changeLeave(-1)}
          onPlus={() => changeLeave(1)}
        />
      </View>
      <Text style={styles.label}>
        {dayCount} {dayCount === 1 ? "DAY" : "DAYS"} IN {city?.name.toUpperCase() ?? ""} · MAX {MAX_DAYS}
      </Text>

      <View style={styles.labelRow}>
        <Text style={styles.label}>INTERESTS</Text>
        <Text style={styles.muted}>{interests.length} selected</Text>
      </View>
      <View style={styles.chips}>
        {INTERESTS.map((interest) => (
          <Chip
            key={interest}
            label={interest}
            selected={interests.includes(interest)}
            onPress={() => toggleInterest(interest)}
          />
        ))}
      </View>

      <Text style={styles.label}>PACE</Text>
      <View style={styles.paceRow}>
        {PACES.map((option) => (
          <Pressable
            key={option}
            onPress={() => setPace(option)}
            style={[styles.paceOption, pace === option && styles.paceSelected]}
          >
            <Text style={[styles.paceText, pace === option && styles.paceTextSelected]}>
              {option[0].toUpperCase() + option.slice(1)}
            </Text>
          </Pressable>
        ))}
      </View>

      {message !== "" && <Text style={styles.message}>{message}</Text>}
      <Button
        title={isGenerating ? "Planning your trip… (up to 30 s)" : "Generate my trip"}
        onPress={handleGenerate}
      />
    </ScrollView>
  );
}

type DateBoxProps = {
  label: string;
  date: Date;
  onMinus: () => void;
  onPlus: () => void;
};

function DateBox({ label, date, onMinus, onPlus }: DateBoxProps) {
  return (
    <View style={styles.dateBox}>
      <Text style={styles.dateLabel}>{label}</Text>
      <Text style={styles.dateText}>{shortDate(date)}</Text>
      <Text style={styles.dateDay}>{weekday(date)}</Text>
      <View style={styles.stepper}>
        <Pressable onPress={onMinus} hitSlop={8} style={styles.stepButton}>
          <Ionicons name="remove" size={18} color={colors.onPrimary} />
        </Pressable>
        <Pressable onPress={onPlus} hitSlop={8} style={styles.stepButton}>
          <Ionicons name="add" size={18} color={colors.onPrimary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  kicker: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
    letterSpacing: 1,
    textAlign: "center",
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
  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  muted: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.textMuted,
  },
  cityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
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
  dates: {
    flexDirection: "row",
    backgroundColor: colors.text,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  divider: {
    width: 1,
    backgroundColor: colors.textMuted,
    marginHorizontal: spacing.md,
  },
  dateBox: {
    flex: 1,
    gap: spacing.xs,
  },
  dateLabel: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.xs,
    color: colors.border,
    letterSpacing: 1,
  },
  dateText: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.xl,
    color: colors.onPrimary,
  },
  dateDay: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.border,
  },
  stepper: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  stepButton: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.textMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  paceRow: {
    flexDirection: "row",
    backgroundColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.xs,
  },
  paceOption: {
    flex: 1,
    alignItems: "center",
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
  },
  paceSelected: {
    backgroundColor: colors.surface,
  },
  paceText: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.textMuted,
  },
  paceTextSelected: {
    fontFamily: fonts.semiBold,
    color: colors.text,
  },
  message: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.primary,
  },
});
