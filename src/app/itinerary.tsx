import { StyleSheet, Text, View } from "react-native";

export default function ItineraryScreen() {
  return (
    <View style={styles.container}>
      <Text>Itinerary</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center" },
});