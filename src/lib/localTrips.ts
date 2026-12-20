import { Language } from "./profile";

// A person as we show them on a card (host or traveller)
export type Person = {
  full_name: string | null;
  birth_year: number | null;
  languages: Language[];
};

export type LocalTrip = {
  id: number;
  host_id: string;
  title: string;
  description: string | null;
  trip_date: string; // "YYYY-MM-DD"
  start_time: string | null; // "HH:MM:SS"
  duration_hours: number;
  meeting_point: string | null;
  interests: string[];
  group_size: number;
  status: "open" | "full" | "cancelled";
  host: Person | null;
};

export type RequestStatus = "pending" | "accepted" | "rejected";

// A join request as the host sees it
export type JoinRequest = {
  id: number;
  local_trip_id: number;
  status: RequestStatus;
  message: string | null;
  traveler: Person | null;
};

// "2026-12-21" -> a Date in the phone's own time zone
export function parseDate(text: string) {
  const [year, month, day] = text.split("-").map(Number);
  return new Date(year, month - 1, day);
}

// "Mon, Dec 21 · 10:00–13:00"
export function tripWhen(trip: LocalTrip) {
  const date = parseDate(trip.trip_date).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  if (!trip.start_time) return date;
  const startHour = Number(trip.start_time.slice(0, 2));
  const endHour = startHour + trip.duration_hours;
  return `${date} · ${startHour}:00–${endHour}:00`;
}

// "Elif Kaya" -> "EK"
export function initials(name: string | null) {
  if (!name) return "?";
  return name
    .split(" ")
    .filter((part) => part !== "")
    .map((part) => part[0].toUpperCase())
    .slice(0, 2)
    .join("");
}

// "Elif, 24"
export function nameAndAge(person: Person | null) {
  if (!person) return "Unknown";
  const firstName = person.full_name?.split(" ")[0] ?? "Unknown";
  if (!person.birth_year) return firstName;
  return `${firstName}, ${new Date().getFullYear() - person.birth_year}`;
}

// "English C1 · Turkish Native"
export function languagesText(person: Person | null) {
  if (!person) return "";
  return person.languages.map((item) => `${item.language} ${item.level}`).join(" · ");
}

// How many of the trip's interests the user shares, as a percentage
export function matchPercent(tripInterests: string[], myInterests: string[]) {
  if (tripInterests.length === 0) return 0;
  const shared = tripInterests.filter((interest) => myInterests.includes(interest));
  return Math.round((shared.length / tripInterests.length) * 100);
}
