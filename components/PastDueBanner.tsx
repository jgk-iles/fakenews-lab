"use client";

import { useState, useTransition } from "react";
import { openBillingPortal } from "@/app/actions/billing";

export default function PastDueBanner() {
  const [isVisible, setIsVisible] = useState(true);
  const [isPending, startTransition] = useTransition();

  if (!isVisible) return null;

  return (
    <div className="past-due-banner" role="alert">
      <div className="past-due-inner">
        <svg
          aria-hidden="true"
          className="past-due-icon"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"
          />
        </svg>

        <div className="past-due-text">
          <p className="past-due-title">Your subscription is past due</p>
          <p>
            Renew now to keep uninterrupted access to your account and all of
            its features.
          </p>
        </div>

        <div className="past-due-actions">
          <button
            type="button"
            // In a transition so the redirect to Stripe isn't an uncaught NEXT_REDIRECT.
            onClick={() => startTransition(() => openBillingPortal())}
            disabled={isPending}
            className="btn btn-solid"
          >
            {isPending ? "Opening billing…" : "Renew subscription"}
          </button>
          <button
            type="button"
            onClick={() => setIsVisible(false)}
            className="past-due-dismiss"
            aria-label="Dismiss subscription reminder"
          >
            <svg
              aria-hidden="true"
              width="18"
              height="18"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18 18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
