import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { ComponentRef, useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { colors, fonts, fontSizes, radius, spacing } from "../constants/theme";
import { useAuth } from "../lib/auth";
import { initials, parseDate } from "../lib/localTrips";
import { supabase } from "../lib/supabase";

// An accepted join request = one conversation between a traveller and a host
type Conversation = {
  id: number;
  traveler_id: string;
  traveler: { full_name: string | null } | null;
  local_trip: {
    title: string;
    trip_date: string;
    start_time: string | null;
    meeting_point: string | null;
    host_id: string;
    host: { full_name: string | null } | null;
  } | null;
};

type Message = {
  id: number;
  sender_id: string;
  body: string;
  created_at: string;
};

const CONVERSATION_FIELDS =
  "id, traveler_id, traveler:profiles(full_name), local_trip:local_trips(title, trip_date, start_time, meeting_point, host_id, host:profiles(full_name))";

// The name of the other person in the conversation
function otherName(conversation: Conversation, myId: string | undefined) {
  const isHost = conversation.local_trip?.host_id === myId;
  const person = isHost ? conversation.traveler : conversation.local_trip?.host;
  return person?.full_name ?? "Unknown";
}

function shortDate(dateText: string) {
  return parseDate(dateText).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function ChatScreen() {
  const { requestId } = useLocalSearchParams<{ requestId?: string }>();

  // No conversation chosen: show the list of all chats
  if (!requestId) return <ConversationList />;
  return <ChatRoom requestId={Number(requestId)} />;
}

// ---------------- List of chats ----------------
function ConversationList() {
  const { profile } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // RLS only returns requests where I am the traveller or the host
    supabase
      .from("join_requests")
      .select(CONVERSATION_FIELDS)
      .eq("status", "accepted")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setConversations((data ?? []) as unknown as Conversation[]);
        setIsLoading(false);
      });
  }, []);

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.listContent}>
      <Text style={styles.kicker}>MESSAGES</Text>
      <Text style={styles.title}>Your chats.</Text>
      <Text style={styles.muted}>A chat opens when a host accepts a request.</Text>

      {!isLoading && conversations.length === 0 && (
        <Text style={styles.muted}>No chats yet. Send a request on Local trips!</Text>
      )}

      {conversations.map((conversation) => {
        const name = otherName(conversation, profile?.id);
        return (
          <Pressable
            key={conversation.id}
            style={styles.listRow}
            onPress={() =>
              router.push({ pathname: "/chat", params: { requestId: String(conversation.id) } })
            }
          >
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials(name)}</Text>
            </View>
            <View style={styles.flex}>
              <Text style={styles.name}>{name}</Text>
              <Text style={styles.muted}>
                {conversation.local_trip?.title} · {shortDate(conversation.local_trip?.trip_date ?? "")}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// ---------------- One chat ----------------
function ChatRoom({ requestId }: { requestId: number }) {
  const { profile } = useAuth();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [showTips, setShowTips] = useState(false);
  const [error, setError] = useState("");
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  // Add messages without showing the same one twice
  function addMessages(newMessages: Message[]) {
    setMessages((current) => {
      const known = new Set(current.map((message) => message.id));
      return [...current, ...newMessages.filter((message) => !known.has(message.id))];
    });
  }

  useEffect(() => {
    // 1. Who and which trip this chat is about
    supabase
      .from("join_requests")
      .select(CONVERSATION_FIELDS)
      .eq("id", requestId)
      .single()
      .then(({ data }) => setConversation(data as unknown as Conversation));

    // 2. The messages so far
    supabase
      .from("messages")
      .select("id, sender_id, body, created_at")
      .eq("join_request_id", requestId)
      .order("created_at")
      .then(({ data, error: loadError }) => {
        if (loadError) setError(loadError.message);
        addMessages((data ?? []) as Message[]);
      });

    // 3. Listen for new messages live (Supabase Realtime)
    const channel = supabase
      .channel(`chat-${requestId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `join_request_id=eq.${requestId}`,
        },
        (payload) => addMessages([payload.new as Message]),
      )
      .subscribe();

    // Stop listening when we leave the screen
    return () => {
      supabase.removeChannel(channel);
    };
  }, [requestId]);

  async function handleSend() {
    const body = text.trim();
    if (body === "") return;
    setText("");

    const { data, error: sendError } = await supabase
      .from("messages")
      .insert({ join_request_id: requestId, body })
      .select("id, sender_id, body, created_at")
      .single();

    if (sendError) {
      setError(sendError.message);
      setText(body);
      return;
    }
    addMessages([data as Message]);
  }

  const trip = conversation?.local_trip;
  const name = conversation ? otherName(conversation, profile?.id) : "";

  return (
    <KeyboardAvoidingView
      style={styles.page}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={100}
    >
      <View style={styles.chatHeader}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials(name)}</Text>
        </View>
        <View style={styles.flex}>
          <Text style={styles.name}>{name}</Text>
          <Text style={styles.muted}>
            {trip ? `${trip.title} · ${shortDate(trip.trip_date)}` : "…"}
          </Text>
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={styles.chatContent}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        <Pressable style={styles.safety} onPress={() => setShowTips(!showTips)}>
          <Ionicons name="shield-checkmark-outline" size={20} color={colors.primary} />
          <View style={styles.flex}>
            <Text style={styles.safetyText}>
              First time meeting? Choose a busy public place and share your plan with someone you
              trust.
            </Text>
            <Text style={styles.safetyLink}>{showTips ? "Hide tips" : "Safety tips"}</Text>
            {showTips && (
              <View style={styles.tips}>
                <Text style={styles.safetyText}>• Meet in daylight at the meeting point.</Text>
                <Text style={styles.safetyText}>• Keep your phone charged and your location on.</Text>
                <Text style={styles.safetyText}>• Don&apos;t share money or ID details in chat.</Text>
                <Text style={styles.safetyText}>• If something feels wrong, leave. Emergency: 112.</Text>
              </View>
            )}
          </View>
        </Pressable>

        {messages.length === 0 && (
          <Text style={[styles.muted, styles.center]}>Say hi and plan where to meet!</Text>
        )}

        {messages.map((message) => {
          const isMine = message.sender_id === profile?.id;
          return (
            <View
              key={message.id}
              style={[styles.bubble, isMine ? styles.myBubble : styles.theirBubble]}
            >
              <Text style={[styles.bubbleText, isMine && styles.myBubbleText]}>{message.body}</Text>
              <Text style={[styles.time, isMine && styles.myTime]}>
                {new Date(message.created_at).toLocaleTimeString("en-GB", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </Text>
            </View>
          );
        })}

        {trip && (
          <View style={styles.meetup}>
            <View style={styles.dateBadge}>
              <Text style={styles.dateBadgeMonth}>
                {parseDate(trip.trip_date)
                  .toLocaleDateString("en-US", { month: "short" })
                  .toUpperCase()}
              </Text>
              <Text style={styles.dateBadgeDay}>{parseDate(trip.trip_date).getDate()}</Text>
            </View>
            <View style={styles.flex}>
              <Text style={styles.name}>
                Meetup{trip.start_time ? ` · ${trip.start_time.slice(0, 5)}` : ""}
              </Text>
              <Text style={styles.muted}>{trip.meeting_point}</Text>
            </View>
          </View>
        )}

        {error !== "" && <Text style={styles.error}>{error}</Text>}
      </ScrollView>

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Write a message…"
          placeholderTextColor={colors.textMuted}
          value={text}
          onChangeText={setText}
          onSubmitEditing={handleSend}
          returnKeyType="send"
        />
        <Pressable style={styles.sendButton} onPress={handleSend}>
          <Ionicons name="arrow-forward" size={20} color={colors.onPrimary} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  center: {
    textAlign: "center",
  },
  listContent: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  kicker: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
    letterSpacing: 1,
    textAlign: "center",
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.xl,
    color: colors.text,
  },
  muted: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.textMuted,
  },
  name: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.md,
    color: colors.text,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.sm,
    color: colors.onPrimary,
  },
  chatHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  chatContent: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
  safety: {
    flexDirection: "row",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  safetyText: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.text,
  },
  safetyLink: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.sm,
    color: colors.primary,
    marginTop: spacing.xs,
  },
  tips: {
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  bubble: {
    maxWidth: "80%",
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  theirBubble: {
    alignSelf: "flex-start",
    backgroundColor: colors.surface,
  },
  myBubble: {
    alignSelf: "flex-end",
    backgroundColor: colors.text,
  },
  bubbleText: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.md,
    color: colors.text,
  },
  myBubbleText: {
    color: colors.onPrimary,
  },
  time: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
    alignSelf: "flex-end",
    marginTop: 2,
  },
  myTime: {
    color: colors.border,
  },
  meetup: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  dateBadge: {
    width: 44,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    backgroundColor: colors.primary,
    alignItems: "center",
  },
  dateBadgeMonth: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.xs,
    color: colors.onPrimary,
  },
  dateBadgeDay: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.lg,
    color: colors.onPrimary,
  },
  error: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.primary,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    fontFamily: fonts.regular,
    fontSize: fontSizes.md,
    color: colors.text,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
});
