import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, fonts, fontSizes, spacing } from "../constants/theme";

type HeaderProps = {
  showBack: boolean;
};

export function Header({ showBack }: HeaderProps) {
  const insets = useSafeAreaInsets();

  function handleLeftPress() {
    if (showBack) {
      router.back();
    }
    // The side menu will open here in session 5.
  }

  return (
    <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
      <Pressable onPress={handleLeftPress} hitSlop={8}>
        <Ionicons name={showBack ? "chevron-back" : "menu"} size={26} color={colors.text} />
      </Pressable>

    <Text style={styles.logo}>travelpal</Text>

      <Pressable onPress={() => router.push("/chat")} hitSlop={8}>
        <Ionicons name="chatbubble-outline" size={24} color={colors.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    backgroundColor: colors.background,
  },
  logo: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.lg,
    color: colors.text,
  },
  
});