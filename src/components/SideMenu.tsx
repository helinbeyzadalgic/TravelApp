import Ionicons from "@expo/vector-icons/Ionicons";
import { Href, router, usePathname } from "expo-router";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, fonts, fontSizes, radius, spacing } from "../constants/theme";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";

type MenuItem = {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  href: Href;
};

type MenuSection = {
  title: string;
  items: MenuItem[];
};

const SECTIONS: MenuSection[] = [
  {
    title: "TRAVEL",
    items: [
      { label: "Home", icon: "home-outline", href: "/home" },
      { label: "Plan a trip", icon: "add", href: "/plan" },
      { label: "My trips", icon: "map-outline", href: "/itinerary" },
    ],
  },
  {
    title: "PEOPLE",
    items: [
      { label: "Local trips", icon: "people-outline", href: "/local-trips" },
      { label: "Host a trip", icon: "star-outline", href: "/host-trip" },
      { label: "Messages", icon: "chatbubble-outline", href: "/chat" },
    ],
  },
  {
    title: "ACCOUNT",
    items: [{ label: "Profile", icon: "person-outline", href: "/profile" }],
  },
];

type SideMenuProps = {
  visible: boolean;
  onClose: () => void;
};

export function SideMenu({ visible, onClose }: SideMenuProps) {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const { profile } = useAuth();

  const name = profile?.full_name ?? "";
  // "Helin Dalgıç" -> "HD"
  const initials = name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  function goTo(href: Href) {
    onClose();
    router.push(href);
  }

  async function handleLogOut() {
    onClose();
    await supabase.auth.signOut();
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.panel}>
          <View style={[styles.top, { paddingTop: insets.top + spacing.md }]}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
            <View>
              <Text style={styles.name}>{name}</Text>
              <Text style={styles.role}>Traveller</Text>
            </View>
          </View>

          <ScrollView contentContainerStyle={styles.list}>
            {SECTIONS.map((section) => (
              <View key={section.title}>
                <Text style={styles.sectionTitle}>{section.title}</Text>
                {section.items.map((item) => {
                  const isActive = pathname === item.href;
                  return (
                    <Pressable
                      key={item.label}
                      onPress={() => goTo(item.href)}
                      style={[styles.item, isActive && styles.itemActive]}
                    >
                      <Ionicons name={item.icon} size={20} color={colors.text} />
                      <Text style={[styles.itemText, isActive && styles.itemTextActive]}>
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </ScrollView>

          <Pressable
            onPress={handleLogOut}
            style={[styles.logOut, { paddingBottom: insets.bottom + spacing.md }]}
          >
            <Text style={styles.logOutText}>Log out</Text>
          </Pressable>
        </View>

        {/* Tapping the dark area next to the menu closes it */}
        <Pressable style={styles.backdrop} onPress={onClose} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    flexDirection: "row",
  },
  panel: {
    width: "80%",
    backgroundColor: colors.surface,
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.text,
    padding: spacing.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.md,
    color: colors.onPrimary,
  },
  name: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.md,
    color: colors.onPrimary,
  },
  role: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.xs,
    color: colors.border,
  },
  list: {
    paddingVertical: spacing.md,
  },
  sectionTitle: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
    letterSpacing: 1,
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    borderLeftWidth: 3,
    borderLeftColor: "transparent",
  },
  itemActive: {
    backgroundColor: colors.background,
    borderLeftColor: colors.primary,
  },
  itemText: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.md,
    color: colors.text,
  },
  itemTextActive: {
    fontFamily: fonts.semiBold,
  },
  logOut: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: spacing.md,
  },
  logOutText: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.textMuted,
  },
});
