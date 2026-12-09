import { Link } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

export default function Index() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Test menu</Text>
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
  container: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16 },
  title: { fontSize: 22, fontWeight: "bold" },
  link: { fontSize: 18, color: "blue" },
});