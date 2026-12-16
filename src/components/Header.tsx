import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, fonts, fontSizes, spacing } from "../constants/theme";
import { SideMenu } from "./SideMenu";

type HeaderProps = {
  showBack: boolean;
};

export function Header({ showBack }: HeaderProps) {
  const insets = useSafeAreaInsets();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  function handleLeftPress() {
    if (showBack) {
      router.back();
    } else {
      setIsMenuOpen(true);
    }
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

      <SideMenu visible={isMenuOpen} onClose={() => setIsMenuOpen(false)} />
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