"use client";

import { useEffect, useRef } from "react";
import { trackLead } from "@/lib/analytics";

/**
 * Sends GA4 `generate_lead` once each time `done` turns true — call it with
 * the form's own success flag. Resets when `done` goes back to false, so a
 * second submission from the same form counts again.
 */
export function useLeadEvent(done: boolean, form: string) {
  const sent = useRef(false);
  useEffect(() => {
    if (!done) {
      sent.current = false;
      return;
    }
    if (sent.current) return;
    sent.current = true;
    trackLead(form);
  }, [done, form]);
}
