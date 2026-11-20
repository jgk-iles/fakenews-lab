import type { ReactNode } from "react";

/**
 * The frame around the sign-in and sign-up pages: a short editorial column on
 * the left and Clerk's form, unboxed, on the right. It renders inside the
 * normal masthead and footer, so signing in never leaves the paper.
 */
export default function AuthShell({
  kicker,
  headline,
  children,
}: {
  kicker: string;
  headline: string;
  children: ReactNode;
}) {
  return (
    <div className="auth">
      <section className="auth-pitch" aria-label="Why sign in">
        <span className="kicker">{kicker}</span>
        <p className="auth-headline">{headline}</p>
        <ul className="auth-points">
          <li>
            <strong>No password needed.</strong> Continue with Google, Apple
            or X, or use a passkey. You can still set one if you prefer.
          </li>
          <li>
            <strong>Or just your email.</strong> We send a six-digit code; type
            it in and you&apos;re through.
          </li>
          <li>
            <strong>Read anywhere.</strong> Your account and subscription follow
            you across devices.
          </li>
        </ul>
      </section>
      <div className="auth-form">{children}</div>
    </div>
  );
}
