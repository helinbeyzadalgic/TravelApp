import { useEffect, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";
import MapView, { Marker, Polyline } from "react-native-maps";

import { colors, fonts, fontSizes, radius } from "../constants/theme";

export type MapStop = {
  id: number;
  position: number;
  name: string;
  latitude: number | null;
  longitude: number | null;
};

type TripMapProps = {
  stops: MapStop[];
  // The stop the user tapped in the list (the map moves to it)
  focusedStopId: number | null;
};

// Istanbul, used until the stops are loaded
const ISTANBUL = {
  latitude: 41.0082,
  longitude: 28.9784,
  latitudeDelta: 0.08,
  longitudeDelta: 0.08,
};

export function TripMap({ stops, focusedStopId }: TripMapProps) {
  const mapRef = useRef<MapView>(null);

  // Only stops that have coordinates can go on the map
  const points = stops.filter((stop) => stop.latitude !== null && stop.longitude !== null);
  const coordinates = points.map((stop) => ({
    latitude: stop.latitude as number,
    longitude: stop.longitude as number,
  }));

  // Zoom the map so that all stops of the day fit on it
  function fitAllStops() {
    if (coordinates.length === 0) return;
    mapRef.current?.fitToCoordinates(coordinates, {
      edgePadding: { top: 50, right: 50, bottom: 50, left: 50 },
      animated: true,
    });
  }

  // Do it again whenever the day (so the list of stops) changes
  useEffect(() => {
    const timer = setTimeout(fitAllStops, 300);
    return () => clearTimeout(timer);
    // We only want to run this when the list of stops changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stops]);

  // When a stop is tapped in the list, move the map to it
  useEffect(() => {
    const stop = points.find((item) => item.id === focusedStopId);
    if (!stop) return;
    mapRef.current?.animateToRegion(
      {
        latitude: stop.latitude as number,
        longitude: stop.longitude as number,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      },
      500,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusedStopId]);

  return (
    <View style={styles.wrapper}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={ISTANBUL}
        onMapReady={fitAllStops}
        // Keep the light map even when the phone is in dark mode (iOS)
        userInterfaceStyle="light"
      >
        {/* The dashed line that connects the stops in order */}
        <Polyline
          coordinates={coordinates}
          strokeColor={colors.primary}
          strokeWidth={3}
          lineDashPattern={[8, 6]}
        />

        {points.map((stop) => (
          <Marker
            key={stop.id}
            coordinate={{ latitude: stop.latitude as number, longitude: stop.longitude as number }}
            title={stop.name}
          >
            {/* Our own marker: a numbered circle instead of the default pin */}
            <View style={[styles.pin, stop.id === focusedStopId && styles.pinFocused]}>
              <Text style={styles.pinText}>{stop.position}</Text>
            </View>
          </Marker>
        ))}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    height: 260,
    borderRadius: radius.lg,
    overflow: "hidden",
  },
  map: {
    flex: 1,
  },
  pin: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.onPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  pinFocused: {
    backgroundColor: colors.text,
  },
  pinText: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.sm,
    color: colors.onPrimary,
  },
});
