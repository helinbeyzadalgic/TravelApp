// Supabase Edge Function: generate-itinerary
// The app sends the trip details here. This function asks Gemini for a
// day-by-day plan and sends the plan back. The Gemini key never leaves the server.

import { createRemoteJWKSet, jwtVerify } from "npm:jose@5";

// Supabase's public keys, used to check that a request comes from a signed-in user
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const JWKS = createRemoteJWKSet(new URL(`${SUPABASE_URL}/auth/v1/.well-known/jwks.json`));

const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
// "gemini-flash-latest" always points to Google's newest Flash model.
// To use another model, add a GEMINI_MODEL secret in Supabase.
const GEMINI_MODEL = Deno.env.get("GEMINI_MODEL") ?? "gemini-flash-latest";
// A lighter model we try when the main one is busy
const BACKUP_MODEL = "gemini-flash-lite-latest";

const MAX_DAYS = 5;
const STOPS_PER_DAY: Record<string, number> = { relaxed: 3, balanced: 4, packed: 6 };

type TripRequest = {
  city: string;
  startDate: string; // "2026-12-20"
  endDate: string;
  interests: string[];
  pace: string;
};

// The shape we want Gemini's answer to have
const responseSchema = {
  type: "OBJECT",
  properties: {
    days: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          day: { type: "INTEGER" },
          title: { type: "STRING" },
          stops: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                name: { type: "STRING" },
                description: { type: "STRING" },
                category: { type: "STRING" },
                start_time: { type: "STRING", description: "24h time, like 09:30" },
                duration_minutes: { type: "INTEGER" },
                latitude: { type: "NUMBER" },
                longitude: { type: "NUMBER" },
              },
              required: ["name", "description", "category", "start_time", "duration_minutes", "latitude", "longitude"],
            },
          },
        },
        required: ["day", "title", "stops"],
      },
    },
  },
  required: ["days"],
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function countDays(startDate: string, endDate: string) {
  const start = new Date(startDate).getTime();
  const end = new Date(endDate).getTime();
  return Math.round((end - start) / (24 * 60 * 60 * 1000)) + 1;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return jsonResponse({ error: "Use POST" }, 405);
  }
  // 1. Only signed-in users may use the AI (it costs quota)
  const token = req.headers.get("Authorization")?.replace("Bearer ", "");
  if (!token) {
    return jsonResponse({ error: "Please sign in" }, 401);
  }
  try {
    const { payload } = await jwtVerify(token, JWKS, { issuer: `${SUPABASE_URL}/auth/v1` });
    if (payload.role !== "authenticated") {
      return jsonResponse({ error: "Please sign in" }, 401);
    }
  } catch {
    return jsonResponse({ error: "Please sign in" }, 401);
  }

  if (!GEMINI_API_KEY) {
    return jsonResponse({ error: "GEMINI_API_KEY secret is missing" }, 500);
  }

  // 2. Read and check what the app sent
  let trip: TripRequest;
  try {
    trip = await req.json();
  } catch {
    return jsonResponse({ error: "Body must be JSON" }, 400);
  }

  const dayCount = countDays(trip.startDate, trip.endDate);
  if (!trip.city || !Number.isFinite(dayCount) || dayCount < 1) {
    return jsonResponse({ error: "Check the city and the dates" }, 400);
  }
  if (dayCount > MAX_DAYS) {
    return jsonResponse({ error: `Trips can be at most ${MAX_DAYS} days` }, 400);
  }
  const interests = Array.isArray(trip.interests) ? trip.interests.slice(0, 10) : [];
  const stopsPerDay = STOPS_PER_DAY[trip.pace] ?? STOPS_PER_DAY.balanced;

  // 3. Write the instructions for Gemini
  const prompt = `You are a local travel guide in ${trip.city}.
Plan a ${dayCount}-day trip from ${trip.startDate} to ${trip.endDate}.
The traveller is interested in: ${interests.join(", ") || "a bit of everything"}.
Plan exactly ${stopsPerDay} stops per day, in a sensible walking or transit order.
Use real, existing places in ${trip.city} with accurate latitude and longitude.
Start each day around 09:30 and include a lunch stop.
Keep each description to one or two short sentences.
Write everything in English.`;

  // 4. Ask Gemini. If it is busy (errors 429, 500, 503), wait and try again,
  //    then try the backup model.
  const requestBody = JSON.stringify({
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema,
    },
  });

  let geminiRes: Response | null = null;
  for (const model of [GEMINI_MODEL, BACKUP_MODEL]) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": GEMINI_API_KEY },
          body: requestBody,
        },
      );
      if (geminiRes.ok || ![429, 500, 503].includes(geminiRes.status)) break;
      console.error(`Gemini ${model} busy (${geminiRes.status}), attempt ${attempt}`);
      await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
    }
    if (geminiRes?.ok) break;
  }

  if (!geminiRes || !geminiRes.ok) {
    const details = await geminiRes?.text();
    console.error("Gemini error", geminiRes?.status, details);
    const busy = geminiRes && [429, 500, 503].includes(geminiRes.status);
    return jsonResponse(
      { error: busy ? "The AI is busy right now, please try again in a minute" : `Gemini error ${geminiRes?.status}` },
      502,
    );
  }

  // 5. Take the JSON text out of Gemini's answer and send it to the app
  const result = await geminiRes.json();
  const text = result?.candidates?.[0]?.content?.parts?.[0]?.text;
  try {
    const itinerary = JSON.parse(text);
    return jsonResponse(itinerary);
  } catch {
    console.error("Could not read Gemini answer", text);
    return jsonResponse({ error: "Could not read the AI answer, try again" }, 502);
  }
});
