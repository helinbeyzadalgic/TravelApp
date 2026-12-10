import { StyleSheet, Text, View } from "react-native";

export default function LocalTripsScreen() {
  return (
    <View style={styles.container}>
      <Text>Local Trips</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center" },
});