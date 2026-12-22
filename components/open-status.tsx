"use client";

import { useEffect, useState } from "react";
import { getOpenStatus, type OpenStatus as OpenStatusType } from "@/lib/hours";
import type { LocationHours } from "@/lib/types";

type OpenStatusProps = {
  hours: LocationHours;
  initialStatus: OpenStatusType;
  variant?: "hero" | "panel";
};

export function OpenStatus({
  hours,
  initialStatus,
  variant = "hero",
}: OpenStatusProps) {
  const [status, setStatus] = useState<OpenStatusType>(initialStatus);

  useEffect(() => {
    function update() {
      setStatus(getOpenStatus({ hours }));
    }
    update();
    const interval = window.setInterval(update, 60_000);
    return () => window.clearInterval(interval);
  }, [hours]);

  return (
    <div
      className={`open-status open-status--${variant} open-status--${status.tone}`}
      suppressHydrationWarning
    >
      <p className="open-status__headline">
        <span className="status-dot" aria-hidden="true" />
        <span className="open-status__label">{status.label}</span>
        {variant === "hero" && (
          <span className="open-status__detail">{status.detail}</span>
        )}
      </p>

      {variant === "panel" && (
        <>
          <p className="open-status__detail">{status.detail}</p>
          <p className="open-status__today">Today: {status.todayHours}</p>
          {status.specialNote && (
            <p className="open-status__note">{status.specialNote}</p>
          )}
        </>
      )}
    </div>
  );
}
