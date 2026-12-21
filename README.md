# travelpal

**travelpal** is a mobile app for travellers in Istanbul. It plans your days with AI, shows the route on a map, and connects you with volunteer locals who open small trips in their city. A traveller sends a request, the local accepts, and a chat opens so they can plan the meetup.

Graduation project, MMF497 (December 2026).

## Features

- **Sign up and profile**: email sign-in, profile with birth year, nationality, languages and interests.
- **AI trip planner**: pick dates, interests and pace; Google Gemini plans a day-by-day itinerary with real places.
- **Map**: numbered stops and the route of each day; tap a stop to zoom in, or open walking directions in Apple Maps or Google Maps.
- **Local trips**: locals open trips (date, time, meeting point, interests, group size). Travellers see a match score and send a join request.
- **Requests**: hosts accept or decline requests; a trip is marked full when its last spot is taken.
- **Live chat**: after a request is accepted, the traveller and the host chat in real time, with safety tips and the meetup details on screen.

## Tech stack

| Part | Technology |
| --- | --- |
| Mobile app | [Expo](https://expo.dev) (React Native, TypeScript), Expo Router |
| Database and sign-in | [Supabase](https://supabase.com) (Postgres, Auth, Row Level Security, Realtime) |
| AI | Google Gemini, called from a Supabase Edge Function |
| Map | react-native-maps (Apple Maps on iOS, Google Maps on Android) |

The Gemini API key never reaches the phone. The app calls the `generate-itinerary` Edge Function, which checks that the user is signed in and then calls Gemini with a key stored in Supabase Secrets.

Every table is protected by Row Level Security: users only see their own trips, only the host and the traveller see a join request, and only the two people in an accepted request can read its chat.

## Project structure

```
src/
  app/          screens (each file is a route: home, plan, itinerary, local-trips, host-trip, chat, profile, login, sign-up)
  components/   shared UI: Button, Card, Chip, Input, Header, SideMenu, TripMap
  constants/    theme.ts (colors, fonts, spacing)
  lib/          supabase client, auth context, profile and local trip helpers
supabase/
  schema.sql                          all tables, RLS policies and functions
  functions/generate-itinerary/       Edge Function that asks Gemini for an itinerary
```

## Run it yourself

You need Node.js, the Expo Go app on your phone and a free Supabase project.

1. **Install**

   ```bash
   npm install
   ```

2. **Database**: in the Supabase dashboard, open the SQL Editor and run `supabase/schema.sql`.

3. **AI**: create a Gemini API key in Google AI Studio and save it in Supabase under Edge Functions > Secrets as `GEMINI_API_KEY`. Create an Edge Function named `generate-itinerary` with the code in `supabase/functions/generate-itinerary/index.ts`, and turn off "Verify JWT with legacy secret" (the function checks the user itself).

4. **Environment**: create a `.env` file in the project root (it is not committed):

   ```
   EXPO_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
   EXPO_PUBLIC_SUPABASE_KEY=<your publishable key>
   ```

5. **Start**

   ```bash
   npx expo start
   ```

   Scan the QR code with your phone's camera (iPhone) or with Expo Go (Android).

## Author

Helin Beyza Dalgıç
