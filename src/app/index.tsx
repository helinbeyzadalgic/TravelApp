import { Redirect } from "expo-router";

// The app starts here. Send the user straight to the Home screen.
export default function Index() {
  return <Redirect href="/home" />;
}
