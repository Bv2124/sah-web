"use client";

import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatTime } from "@/lib/format";
import { acquireLive, socketUrl, type LiveSocket } from "@/lib/socket";
import type { LocationChanged, LocationPoint } from "@/types/api";
import { newest } from "../location";
import { LiveMap } from "./map";

/**
 * The technician's live position while the location window is open (from 2 hours before the start – docs/SPEC.md §8).
 * The page passes the latest saved point; new ones arrive over the shared live connection after `service:join`, which
 * is asked again every time the connection comes back (rooms don't survive a reconnect).
 */
export function LiveLocationCard({ serviceId, address, initial }: { serviceId: string; address: { lat: number; lng: number }; initial: LocationPoint | null }) {
  const [pushed, setPushed] = useState<LocationPoint | null>(null);
  // The page's point (fresh on every refresh) or the last pushed one, whichever is newer.
  const point = newest(initial, pushed);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    const live = acquireLive();
    if (!live) return;
    const { socket } = live;

    const join = () =>
      socket.emit("service:join", { serviceId }, (answer) => {
        if (!answer.ok) setProblem(answer.error.message);
        else if (!answer.track) setProblem("Live location isn’t available for this service right now.");
        else setProblem(null);
      });
    const onLocation = (update: LocationChanged) => {
      if (update.serviceId !== serviceId) return;
      setPushed({ lat: update.lat, lng: update.lng, accuracy: update.accuracy, updatedAt: update.updatedAt });
    };

    socket.on("connect", join);
    socket.on("location:changed", onLocation);
    if (socket.connected) join();

    return () => {
      socket.off("connect", join);
      socket.off("location:changed", onLocation);
      leave(socket, serviceId);
      live.release();
    };
  }, [serviceId]);

  const configured = socketUrl() !== null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Live location</CardTitle>
        <CardDescription>
          {point
            ? `Last update at ${formatTime(point.updatedAt)}${point.accuracy ? ` (within about ${Math.round(point.accuracy)} m)` : ""}.`
            : "The technician hasn’t shared a location yet. It appears here as soon as their app sends one."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <LiveMap address={address} technician={point ? { lat: point.lat, lng: point.lng, accuracy: point.accuracy } : null} />
        <ul className="flex flex-wrap gap-4 text-sm text-muted-foreground">
          <li className="flex items-center gap-2">
            <span aria-hidden className="inline-block size-3 rounded-full border-[3px] border-[#34503f] bg-white" />
            Service address
          </li>
          <li className="flex items-center gap-2">
            <span aria-hidden className="inline-block size-3 rounded-full bg-[#4f6f5d]" />
            Technician
          </li>
        </ul>
        {/* Always in the page, so a problem that arrives later over the live connection is read out. */}
        <p role="status" className="text-sm text-destructive empty:hidden">
          {problem}
        </p>
        {!configured ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin aria-hidden className="size-4" />
            Live updates aren’t set up for this portal, so the position refreshes with the page.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function leave(socket: LiveSocket, serviceId: string) {
  if (socket.connected) socket.emit("service:leave", { serviceId }, () => undefined);
}
