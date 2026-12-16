export type Language = {
  language: string;
  level: string;
};

export type Profile = {
  id: string;
  full_name: string | null;
  birth_year: number | null;
  gender: string | null;
  nationality: string | null;
  languages: Language[];
  interests: string[];
  bio: string | null;
  avatar_url: string | null;
  is_local: boolean;
};

export const GENDERS = ["Woman", "Man", "Other"];

export const LANGUAGE_LEVELS = ["Native", "C2", "C1", "B2", "B1", "A2", "A1"];

export const INTERESTS = [
  "History",
  "Local food",
  "Photography",
  "Museums",
  "Coffee & Cafés",
  "Nightlife",
  "Bosphorus & Views",
  "Street food",
  "Hidden gems",
  "TV & Film spots",
  "Art",
  "Architecture",
  "Shopping",
  "Nature & Parks",
  "Music",
];

export const MIN_INTERESTS = 3;

// A profile is complete when every field that matching needs is filled in
export function isProfileComplete(profile: Profile | null): boolean {
  if (profile === null) {
    return false;
  }
  return (
    profile.full_name !== null &&
    profile.birth_year !== null &&
    profile.gender !== null &&
    profile.nationality !== null &&
    profile.languages.length > 0 &&
    profile.interests.length >= MIN_INTERESTS
  );
}
