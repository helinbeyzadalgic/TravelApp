import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { Input } from "../components/Input";
import { colors, fonts, fontSizes, radius, spacing } from "../constants/theme";
import { useAuth } from "../lib/auth";
import {
  initials,
  JoinRequest,
  languagesText,
  LocalTrip,
  matchPercent,
  nameAndAge,
  RequestStatus,
  tripWhen,
} from "../lib/localTrips";
import { supabase } from "../lib/supabase";

export default function LocalTripsScreen() {
  const { profile } = useAuth();

  const [trips, setTrips] = useState<LocalTrip[]>([]);
  // How many travellers each trip has accepted: { tripId: count }
  const [acceptedCounts, setAcceptedCounts] = useState<Record<number, number>>({});
  // The status of my own request for each trip: { tripId: "pending" }
  const [myRequests, setMyRequests] = useState<Record<number, RequestStatus>>({});
  // The id of my own request for each trip: { tripId: requestId } (to open the chat)
  const [myRequestIds, setMyRequestIds] = useState<Record<number, number>>({});
  // Requests that travellers sent to the trips I host
  const [hostRequests, setHostRequests] = useState<JoinRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState("");

  async function loadTrips() {
    if (!profile) return;
    const now = new Date();
    const todayText = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

    // 1. Upcoming trips, with the host's profile joined in
    const { data, error } = await supabase
      .from("local_trips")
      .select("*, host:profiles(full_name, birth_year, languages)")
      .gte("trip_date", todayText)
      .neq("status", "cancelled")
      .order("trip_date")
      .order("start_time");

    if (error) {
      setMessage(error.message);
      setIsLoading(false);
      return;
    }
    const loaded = data as LocalTrip[];

    // 2. How many travellers are already accepted on each trip
    const counts: Record<number, number> = {};
    await Promise.all(
      loaded.map(async (trip) => {
        const { data: count } = await supabase.rpc("accepted_count", { trip_id: trip.id });
        counts[trip.id] = count ?? 0;
      }),
    );

    // 3. My own requests (RLS also shows requests on trips I host, so filter by me)
    const { data: requests } = await supabase
      .from("join_requests")
      .select("id, local_trip_id, status")
      .eq("traveler_id", profile.id);
    const statuses: Record<number, RequestStatus> = {};
    const requestIds: Record<number, number> = {};
    for (const request of requests ?? []) {
      statuses[request.local_trip_id] = request.status;
      requestIds[request.local_trip_id] = request.id;
    }

    // 4. Requests on the trips I host, with each traveller's profile
    const myTripIds = loaded.filter((trip) => trip.host_id === profile.id).map((trip) => trip.id);
    let incoming: JoinRequest[] = [];
    if (myTripIds.length > 0) {
      const { data: hostData } = await supabase
        .from("join_requests")
        .select("id, local_trip_id, status, message, traveler:profiles(full_name, birth_year, languages)")
        .in("local_trip_id", myTripIds)
        .order("created_at");
      incoming = (hostData ?? []) as unknown as JoinRequest[];
    }

    setTrips(loaded);
    setAcceptedCounts(counts);
    setMyRequests(statuses);
    setMyRequestIds(requestIds);
    setHostRequests(incoming);
    setIsLoading(false);
  }

  // Load again every time the screen comes into view
  useFocusEffect(
    useCallback(() => {
      loadTrips();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [profile?.id]),
  );

  async function sendRequest(tripId: number, note: string) {
    const { data, error } = await supabase
      .from("join_requests")
      .insert({ local_trip_id: tripId, message: note.trim() })
      .select("id")
      .single();
    if (error) {
      setMessage(error.message);
      return;
    }
    setMyRequests({ ...myRequests, [tripId]: "pending" });
    setMyRequestIds({ ...myRequestIds, [tripId]: data.id });
  }

  // Host: accept or reject a traveller
  async function answerRequest(trip: LocalTrip, requestId: number, answer: RequestStatus) {
    const accepted = acceptedCounts[trip.id] ?? 0;
    if (answer === "accepted" && accepted >= trip.group_size) {
      setMessage("This trip is already full.");
      return;
    }

    const { error } = await supabase
      .from("join_requests")
      .update({ status: answer })
      .eq("id", requestId);
    if (error) {
      setMessage(error.message);
      return;
    }

    // The last free spot is taken: mark the trip as full
    if (answer === "accepted" && accepted + 1 >= trip.group_size) {
      await supabase.from("local_trips").update({ status: "full" }).eq("id", trip.id);
    }

    loadTrips();
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={styles.kicker}>LOCAL TRIPS · ISTANBUL</Text>
      <Text style={styles.title}>
        {isLoading
          ? "Loading local trips…"
          : `${trips.length} local ${trips.length === 1 ? "trip" : "trips"} coming up.`}
      </Text>
      <Text style={styles.muted}>
        Hosted by volunteer locals. Send a request, and chat opens once the host accepts.
      </Text>

      {message !== "" && <Text style={styles.message}>{message}</Text>}

      {trips.map((trip) => (
        <TripCard
          key={trip.id}
          trip={trip}
          isMine={trip.host_id === profile?.id}
          spotsLeft={trip.group_size - (acceptedCounts[trip.id] ?? 0)}
          match={matchPercent(trip.interests, profile?.interests ?? [])}
          requestStatus={myRequests[trip.id]}
          myRequestId={myRequestIds[trip.id]}
          onSend={(note) => sendRequest(trip.id, note)}
          requests={hostRequests.filter((request) => request.local_trip_id === trip.id)}
          onAnswer={(requestId, answer) => answerRequest(trip, requestId, answer)}
        />
      ))}
    </ScrollView>
  );
}

// Open the chat of an accepted request
function openChat(requestId: number) {
  router.push({ pathname: "/chat", params: { requestId: String(requestId) } });
}

type TripCardProps = {
  trip: LocalTrip;
  isMine: boolean;
  spotsLeft: number;
  match: number;
  requestStatus: RequestStatus | undefined;
  myRequestId: number | undefined;
  onSend: (note: string) => void;
  requests: JoinRequest[];
  onAnswer: (requestId: number, answer: RequestStatus) => void;
};

function TripCard({
  trip,
  isMine,
  spotsLeft,
  match,
  requestStatus,
  myRequestId,
  onSend,
  requests,
  onAnswer,
}: TripCardProps) {
  const [isWriting, setIsWriting] = useState(false);
  const [note, setNote] = useState("");

  // What the bottom-right of the card says
  let statusText = "";
  if (isMine) statusText = "Your trip";
  else if (requestStatus === "pending") statusText = "Request sent";
  else if (requestStatus === "accepted") statusText = "You're in!";
  else if (requestStatus === "rejected") statusText = "Not this time";
  else if (spotsLeft <= 0) statusText = "Full";

  return (
    <Card>
      <View style={styles.titleRow}>
        <Text style={styles.tripTitle}>{trip.title}</Text>
        {!isMine && <Text style={styles.match}>{match}%</Text>}
      </View>
      <Text style={styles.muted}>
        {tripWhen(trip)}
        {trip.meeting_point ? ` · ${trip.meeting_point}` : ""}
      </Text>
      {trip.description ? <Text style={styles.description}>{trip.description}</Text> : null}

      <View style={styles.hostRow}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials(trip.host?.full_name ?? null)}</Text>
        </View>
        <View style={styles.hostInfo}>
          <Text style={styles.hostName}>{nameAndAge(trip.host)}</Text>
          <Text style={styles.muted}>{languagesText(trip.host)}</Text>
        </View>
      </View>

      <View style={styles.bottomRow}>
        <Text style={styles.spots}>
          {Math.max(spotsLeft, 0)} of {trip.group_size} spots left
        </Text>
        {statusText !== "" && <Text style={styles.statusText}>{statusText}</Text>}
      </View>

      {requestStatus === "accepted" && myRequestId !== undefined && (
        <Button title="Open chat" onPress={() => openChat(myRequestId)} />
      )}

      {statusText === "" && !isWriting && (
        <Button title="Request to join" onPress={() => setIsWriting(true)} />
      )}

      {statusText === "" && isWriting && (
        <View style={styles.requestBox}>
          <Input
            label="Say hi to the host"
            placeholder="Hi! I'd love to join, I'm into photography."
            value={note}
            onChangeText={setNote}
          />
          <Button
            title="Send request"
            onPress={() => {
              onSend(note);
              setIsWriting(false);
            }}
          />
        </View>
      )}

      {isMine && (
        <View style={styles.requests}>
          <Text style={styles.requestsTitle}>
            {requests.length === 0 ? "No requests yet" : `REQUESTS · ${requests.length}`}
          </Text>
          {requests.map((request) => (
            <RequestRow key={request.id} request={request} onAnswer={onAnswer} />
          ))}
        </View>
      )}
    </Card>
  );
}

type RequestRowProps = {
  request: JoinRequest;
  onAnswer: (requestId: number, answer: RequestStatus) => void;
};

// One traveller who wants to join, as the host sees them
function RequestRow({ request, onAnswer }: RequestRowProps) {
  return (
    <View style={styles.requestRow}>
      <View style={styles.hostRow}>
        <View style={[styles.avatar, styles.smallAvatar]}>
          <Text style={styles.avatarText}>{initials(request.traveler?.full_name ?? null)}</Text>
        </View>
        <View style={styles.hostInfo}>
          <Text style={styles.hostName}>{nameAndAge(request.traveler)}</Text>
          <Text style={styles.muted}>{languagesText(request.traveler)}</Text>
        </View>
      </View>
      {request.message ? <Text style={styles.description}>“{request.message}”</Text> : null}

      {request.status === "pending" ? (
        <View style={styles.answerRow}>
          <View style={styles.answerButton}>
            <Button title="Decline" variant="secondary" onPress={() => onAnswer(request.id, "rejected")} />
          </View>
          <View style={styles.answerButton}>
            <Button title="Accept" onPress={() => onAnswer(request.id, "accepted")} />
          </View>
        </View>
      ) : request.status === "accepted" ? (
        <View style={styles.answerRow}>
          <Text style={[styles.statusText, styles.flex]}>Accepted</Text>
          <View style={styles.answerButton}>
            <Button title="Chat" variant="secondary" onPress={() => openChat(request.id)} />
          </View>
        </View>
      ) : (
        <Text style={styles.statusText}>Declined</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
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
  message: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.primary,
  },
  titleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
  tripTitle: {
    flex: 1,
    fontFamily: fonts.bold,
    fontSize: fontSizes.lg,
    color: colors.text,
  },
  match: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.md,
    color: colors.primary,
  },
  description: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.text,
  },
  hostRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginTop: spacing.xs,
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
  hostInfo: {
    flex: 1,
  },
  hostName: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.md,
    color: colors.text,
  },
  bottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  spots: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.sm,
    color: colors.text,
  },
  statusText: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.sm,
    color: colors.primary,
  },
  requestBox: {
    gap: spacing.sm,
  },
  requests: {
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
    marginTop: spacing.xs,
  },
  requestsTitle: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
    letterSpacing: 1,
  },
  requestRow: {
    gap: spacing.sm,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  smallAvatar: {
    width: 36,
    height: 36,
  },
  answerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  answerButton: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
});
