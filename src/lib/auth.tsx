import { Session } from "@supabase/supabase-js";
import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { AppState } from "react-native";

import { Profile } from "./profile";
import { supabase } from "./supabase";

type AuthContextValue = {
  session: Session | null;
  profile: Profile | null;
  isLoading: boolean;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue>({
  session: null,
  profile: null,
  isLoading: true,
  refreshProfile: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isSessionLoading, setIsSessionLoading] = useState(true);
  // Whose profile is loaded right now (so we know when it is still loading)
  const [profileUserId, setProfileUserId] = useState<string | null>(null);

  const userId = session?.user.id;

  useEffect(() => {
    // 1. Check if a session was saved on the phone last time
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setIsSessionLoading(false);
    });

    // 2. Listen for log in and log out
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    // 3. Refresh the session only while the app is open
    const appStateListener = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        supabase.auth.startAutoRefresh();
      } else {
        supabase.auth.stopAutoRefresh();
      }
    });

    return () => {
      subscription.unsubscribe();
      appStateListener.remove();
    };
  }, []);

  // 4. Load the profile of the signed-in user
  async function loadProfile(id: string) {
    const { data } = await supabase.from("profiles").select("*").eq("id", id).single();
    setProfile(data);
    setProfileUserId(id);
  }

  useEffect(() => {
    if (userId === undefined) {
      setProfile(null);
      setProfileUserId(null);
      return;
    }
    loadProfile(userId);
  }, [userId]);

  const isProfileLoading = userId !== undefined && profileUserId !== userId;

  async function refreshProfile() {
    if (userId !== undefined) {
      await loadProfile(userId);
    }
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        isLoading: isSessionLoading || isProfileLoading,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
