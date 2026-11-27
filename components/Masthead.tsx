import Link from "next/link";
import { Show, UserButton } from "@clerk/nextjs";
import SignOut from "./SignOut";
import { MastheadSignIn } from "./AuthButtons";
import { subscribeHref } from "@/lib/subscribe-shared";

const SECTIONS = ["Politics", "Business", "Technology", "Science", "Culture"];

export default function Masthead() {
  return (
    <header className="masthead">
      <div className="masthead-bar">
        <Link href="/" className="wordmark">
          The Daily Fabrication
        </Link>

        <nav className="masthead-actions">
          {/*
            Clerk's control components. Note this is `<Show when="...">` — the
            older `<SignedIn>` / `<SignedOut>` components you'll see in most
            tutorials are the previous API.
          */}
          {/*
            Modal mode: sign-in pops over the current page, themed by the
            appearance on <ClerkProvider>, so the reader never leaves it.
          */}
          <Show when="signed-out">
            <MastheadSignIn />
            {/*
              A plain link to the landing page, which carries the funnel from
              here: its `subscribe_page_viewed` event records source=masthead.
            */}
            <Link href={subscribeHref({ source: "masthead", slug: null })} className="btn btn-solid">
              Subscribe
            </Link>
          </Show>

          <Show when="signed-in">
            <Link href="/account" className="btn btn-quiet">
              Account
            </Link>
            <UserButton />
            <SignOut />
          </Show>
        </nav>
      </div>

      <nav className="sections">
        {SECTIONS.map((s) => (
          <span key={s} className="section-link">
            {s}
          </span>
        ))}
      </nav>
    </header>
  );
}
