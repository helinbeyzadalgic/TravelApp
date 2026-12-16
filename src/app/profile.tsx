import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Button } from "../components/Button";
import { Chip } from "../components/Chip";
import { Input } from "../components/Input";
import { colors, fonts, fontSizes, radius, spacing } from "../constants/theme";
import { useAuth } from "../lib/auth";
import {
  GENDERS,
  INTERESTS,
  isProfileComplete,
  Language,
  LANGUAGE_LEVELS,
  MIN_INTERESTS,
} from "../lib/profile";
import { supabase } from "../lib/supabase";

export default function ProfileScreen() {
  const { session, profile, refreshProfile } = useAuth();

  // Start the form with what is already saved in the profile
  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [birthYear, setBirthYear] = useState(profile?.birth_year?.toString() ?? "");
  const [gender, setGender] = useState(profile?.gender ?? "");
  const [nationality, setNationality] = useState(profile?.nationality ?? "");
  const [languages, setLanguages] = useState<Language[]>(profile?.languages ?? []);
  const [interests, setInterests] = useState<string[]>(profile?.interests ?? []);

  // The language that is being added right now
  const [newLanguage, setNewLanguage] = useState("");
  const [newLevel, setNewLevel] = useState("Native");

  const [message, setMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  function addLanguage() {
    const name = newLanguage.trim();
    if (name === "") {
      return;
    }
    setLanguages([...languages, { language: name, level: newLevel }]);
    setNewLanguage("");
    setNewLevel("Native");
  }

  function removeLanguage(index: number) {
    setLanguages(languages.filter((_item, i) => i !== index));
  }

  function toggleInterest(interest: string) {
    if (interests.includes(interest)) {
      setInterests(interests.filter((item) => item !== interest));
    } else {
      setInterests([...interests, interest]);
    }
  }

  async function handleSave() {
    if (isSaving || session === null) {
      return;
    }

    const year = Number(birthYear);
    const thisYear = new Date().getFullYear();
    if (!Number.isInteger(year) || year < 1900 || year > thisYear - 16) {
      setMessage("Please enter a valid birth year. You must be at least 16.");
      return;
    }

    const updatedProfile = {
      full_name: fullName.trim() || null,
      birth_year: year,
      gender: gender || null,
      nationality: nationality.trim() || null,
      languages,
      interests,
    };

    if (!isProfileComplete({ ...profile!, ...updatedProfile })) {
      setMessage(
        `Please fill in every field, add a language and pick at least ${MIN_INTERESTS} interests.`
      );
      return;
    }

    setIsSaving(true);
    setMessage("");

    const { error } = await supabase
      .from("profiles")
      .update(updatedProfile)
      .eq("id", session.user.id);

    if (error) {
      setMessage(error.message);
    } else {
      setMessage("Profile saved.");
      await refreshProfile();
    }
    setIsSaving(false);
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title}>Your profile.</Text>
      <Text style={styles.subtitle}>
        Locals and travellers are matched by languages and interests.
      </Text>

      <Input label="Full name" value={fullName} onChangeText={setFullName} />
      <Input
        label="Birth year"
        placeholder="2002"
        keyboardType="number-pad"
        maxLength={4}
        value={birthYear}
        onChangeText={setBirthYear}
      />

      <Text style={styles.label}>GENDER</Text>
      <View style={styles.chips}>
        {GENDERS.map((option) => (
          <Chip
            key={option}
            label={option}
            selected={gender === option}
            onPress={() => setGender(option)}
          />
        ))}
      </View>

      <Input
        label="Nationality"
        placeholder="Turkish"
        value={nationality}
        onChangeText={setNationality}
      />

      <Text style={styles.label}>LANGUAGES</Text>
      <View style={styles.chips}>
        {languages.map((item, index) => (
          <Pressable
            key={item.language + index}
            style={styles.languageChip}
            onPress={() => removeLanguage(index)}
          >
            <Text style={styles.languageText}>
              {item.language} <Text style={styles.languageLevel}>{item.level}</Text> ✕
            </Text>
          </Pressable>
        ))}
      </View>
      <Input
        label="Add language"
        placeholder="English"
        value={newLanguage}
        onChangeText={setNewLanguage}
      />
      <View style={styles.chips}>
        {LANGUAGE_LEVELS.map((level) => (
          <Chip
            key={level}
            label={level}
            selected={newLevel === level}
            onPress={() => setNewLevel(level)}
          />
        ))}
      </View>
      <Button title="+ Add language" variant="secondary" onPress={addLanguage} />

      <View style={styles.row}>
        <Text style={styles.label}>INTERESTS</Text>
        <Text style={styles.hint}>
          {interests.length} selected · pick at least {MIN_INTERESTS}
        </Text>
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

      {message !== "" && <Text style={styles.message}>{message}</Text>}

      <Button title={isSaving ? "Saving..." : "Save profile"} onPress={handleSave} />
      <Button title="Log out" variant="secondary" onPress={() => supabase.auth.signOut()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.xl,
    color: colors.text,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.textMuted,
  },
  label: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
    letterSpacing: 1,
  },
  hint: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  languageChip: {
    backgroundColor: colors.text,
    borderRadius: radius.pill,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  languageText: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.onPrimary,
  },
  languageLevel: {
    fontFamily: fonts.bold,
  },
  message: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.primary,
  },
});
