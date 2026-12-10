import { StyleSheet, Text, View } from "react-native";

export default function HostTripScreen() {
  return (
    <View style={styles.container}>
      <Text>Host a Trip</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center" },
});