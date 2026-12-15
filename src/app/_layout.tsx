import {
  Inter_400Regular,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { Stack } from "expo-router";

import { Header } from "../components/Header";
import { AuthProvider, useAuth } from "../lib/auth";

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  if (!fontsLoaded) {
    return null;
  }

  return (
    <AuthProvider>
      <RootNavigator />
    </AuthProvider>
  );
}

function RootNavigator() {
  const { session, isLoading } = useAuth();

  if (isLoading) {
    return null;
  }

  const isSignedIn = session !== null;

  return (
    <Stack
      screenOptions={{
        header: ({ back }) => <Header showBack={back !== undefined} />,
      }}
    >
      {/* Only for signed-in users */}
      <Stack.Protected guard={isSignedIn}>
        <Stack.Screen name="index" />
        <Stack.Screen name="home" />
        <Stack.Screen name="plan" />
        <Stack.Screen name="itinerary" />
        <Stack.Screen name="local-trips" />
        <Stack.Screen name="host-trip" />
        <Stack.Screen name="chat" />
        <Stack.Screen name="profile" />
      </Stack.Protected>

      {/* Only for signed-out users */}
      <Stack.Protected guard={!isSignedIn}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="sign-up" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}
