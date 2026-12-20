import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { Button } from "../components/Button";
import { Chip } from "../components/Chip";
import { Input } from "../components/Input";
import { colors, fonts, fontSizes, radius, spacing } from "../constants/theme";
import { useAuth } from "../lib/auth";
import { INTERESTS } from "../lib/profile";
import { supabase } from "../lib/supabase";

const MAX_GROUP_SIZE = 8;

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

export default function HostTripScreen() {
  const { profile, refreshProfile } = useAuth();

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [city, setCity] = useState<{ id: number; name: string } | null>(null);
  const [date, setDate] = useState(addDays(today, 1));
  const [startHour, setStartHour] = useState(10);
  const [hours, setHours] = useState(3);
  const [title, setTitle] = useState("");
  const [meetingPoint, setMeetingPoint] = useState("");
  const [description, setDescription] = useState("");
  const [interests, setInterests] = useState<string[]>([]);
  const [groupSize, setGroupSize] = useState(3);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState("");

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

  function changeDate(step: number) {
    const next = addDays(date, step);
    if (next <= today) return; // trips start tomorrow at the earliest
    setDate(next);
  }
  function changeStartHour(step: number) {
    const next = startHour + step;
    if (next < 6 || next + hours > 23) return;
    setStartHour(next);
  }
  function changeHours(step: number) {
    const next = hours + step;
    if (next < 1 || next > 8 || startHour + next > 23) return;
    setHours(next);
  }
  function changeGroupSize(step: number) {
    const next = groupSize + step;
    if (next < 1 || next > MAX_GROUP_SIZE) return;
    setGroupSize(next);
  }

  function toggleInterest(interest: string) {
    if (interests.includes(interest)) {
      setInterests(interests.filter((item) => item !== interest));
    } else {
      setInterests([...interests, interest]);
    }
  }

  async function handlePublish() {
    if (isSaving || city === null) return;
    if (title.trim() === "" || meetingPoint.trim() === "") {
      setMessage("Please add a title and a meeting point.");
      return;
    }
    if (interests.length === 0) {
      setMessage("Pick at least one interest.");
      return;
    }
    setIsSaving(true);
    setMessage("");

    // 1. Save the trip (host_id is filled in by Supabase: auth.uid())
    const { error } = await supabase.from("local_trips").insert({
      city_id: city.id,
      title: title.trim(),
      description: description.trim(),
      trip_date: toDateText(date),
      start_time: `${String(startHour).padStart(2, "0")}:00`,
      duration_hours: hours,
      meeting_point: meetingPoint.trim(),
      interests,
      group_size: groupSize,
    });

    if (error) {
      setMessage(error.message);
      setIsSaving(false);
      return;
    }

    // 2. Mark the user as a local in their profile
    if (profile && !profile.is_local) {
      await supabase.from("profiles").update({ is_local: true }).eq("id", profile.id);
      await refreshProfile();
    }

    setIsSaving(false);
    router.replace("/local-trips");
  }

  const languages = profile?.languages.map((item) => item.language).join(", ") ?? "";

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={styles.kicker}>BECOME A LOCAL</Text>
      <Text style={styles.title}>Show travellers your city.</Text>
      <Text style={styles.muted}>
        Open a trip. Travellers send requests, and you choose who joins. It&apos;s free and
        voluntary.
      </Text>

      <Text style={styles.label}>CITY</Text>
      <View style={styles.cityRow}>
        <View style={styles.cityPill}>
          <Ionicons name="location-outline" size={16} color={colors.onPrimary} />
          <Text style={styles.cityPillText}>{city?.name ?? "…"}</Text>
        </View>
        <Text style={styles.muted}>More cities coming soon</Text>
      </View>

      <View style={styles.darkCard}>
        <StepBox
          label="DATE"
          value={date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          note={date.toLocaleDateString("en-US", { weekday: "long" })}
          onMinus={() => changeDate(-1)}
          onPlus={() => changeDate(1)}
        />
        <View style={styles.divider} />
        <StepBox
          label="START"
          value={`${startHour}:00`}
          note={`until ${startHour + hours}:00`}
          onMinus={() => changeStartHour(-1)}
          onPlus={() => changeStartHour(1)}
        />
        <View style={styles.divider} />
        <StepBox
          label="LENGTH"
          value={`${hours} h`}
          note={hours === 1 ? "1 hour" : `${hours} hours`}
          onMinus={() => changeHours(-1)}
          onPlus={() => changeHours(1)}
        />
      </View>

      <Input
        label="Trip title"
        placeholder="Balat colors & coffee walk"
        value={title}
        onChangeText={setTitle}
      />
      <Input
        label="Meeting point"
        placeholder="Fener ferry pier, Balat"
        value={meetingPoint}
        onChangeText={setMeetingPoint}
      />

      <Text style={styles.label}>WHAT WE&apos;LL DO</Text>
      <TextInput
        style={styles.textArea}
        placeholder="Colorful streets, a church on the Golden Horn and the oldest café in the area."
        placeholderTextColor={colors.textMuted}
        value={description}
        onChangeText={setDescription}
        multiline
      />

      <View style={styles.labelRow}>
        <Text style={styles.label}>TRIP INTERESTS</Text>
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

      <View style={styles.groupRow}>
        <View>
          <Text style={styles.groupTitle}>Group size</Text>
          <Text style={styles.muted}>Travellers who can join</Text>
        </View>
        <View style={styles.groupStepper}>
          <Pressable onPress={() => changeGroupSize(-1)} hitSlop={8} style={styles.lightButton}>
            <Ionicons name="remove" size={18} color={colors.text} />
          </Pressable>
          <Text style={styles.groupNumber}>{groupSize}</Text>
          <Pressable onPress={() => changeGroupSize(1)} hitSlop={8} style={styles.darkButton}>
            <Ionicons name="add" size={18} color={colors.onPrimary} />
          </Pressable>
        </View>
      </View>

      {message !== "" && <Text style={styles.message}>{message}</Text>}
      <Button title={isSaving ? "Publishing…" : "Publish trip"} onPress={handlePublish} />
      <Text style={[styles.muted, styles.center]}>
        Your languages come from your profile: {languages}
      </Text>
    </ScrollView>
  );
}

type StepBoxProps = {
  label: string;
  value: string;
  note: string;
  onMinus: () => void;
  onPlus: () => void;
};

// One column of the dark card: a value with − and + buttons
function StepBox({ label, value, note, onMinus, onPlus }: StepBoxProps) {
  return (
    <View style={styles.stepBox}>
      <Text style={styles.stepLabel}>{label}</Text>
      <Text style={styles.stepValue}>{value}</Text>
      <Text style={styles.stepNote}>{note}</Text>
      <View style={styles.stepper}>
        <Pressable onPress={onMinus} hitSlop={8} style={styles.stepButton}>
          <Ionicons name="remove" size={16} color={colors.onPrimary} />
        </Pressable>
        <Pressable onPress={onPlus} hitSlop={8} style={styles.stepButton}>
          <Ionicons name="add" size={16} color={colors.onPrimary} />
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
  center: {
    textAlign: "center",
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
  darkCard: {
    flexDirection: "row",
    backgroundColor: colors.text,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  divider: {
    width: 1,
    backgroundColor: colors.textMuted,
    marginHorizontal: spacing.sm,
  },
  stepBox: {
    flex: 1,
    gap: spacing.xs,
  },
  stepLabel: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.xs,
    color: colors.border,
    letterSpacing: 1,
  },
  stepValue: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.lg,
    color: colors.onPrimary,
  },
  stepNote: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.xs,
    color: colors.border,
  },
  stepper: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  stepButton: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.textMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  textArea: {
    minHeight: 96,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    fontFamily: fonts.regular,
    fontSize: fontSizes.md,
    color: colors.text,
    textAlignVertical: "top",
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  groupRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  groupTitle: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.md,
    color: colors.text,
  },
  groupStepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  groupNumber: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.lg,
    color: colors.text,
    minWidth: 20,
    textAlign: "center",
  },
  lightButton: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  darkButton: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
  },
  message: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.primary,
  },
});
