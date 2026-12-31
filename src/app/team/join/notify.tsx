"use client";
import { useEffect } from "react";

/** Only a dirty signal leaves this page. The receiving tab rechecks its own session. */
export function Notify() {
  useEffect(() => {
    const updates = new BroadcastChannel("ri-invitation-claimed");
    updates.postMessage("changed");
    updates.close();
  }, []);
  return null;
}
