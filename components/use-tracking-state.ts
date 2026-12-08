"use client";

import { useSyncExternalStore } from "react";
import { onTrackingState, trackingState, type TrackingState } from "@/lib/consent";

/** The visitor's tracking state (`lib/consent.ts`), live. `pending` while server rendering. */
export function useTrackingState(): TrackingState {
  return useSyncExternalStore(
    (notify) => onTrackingState(notify),
    trackingState,
    () => "pending",
  );
}
