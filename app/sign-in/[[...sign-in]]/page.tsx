import type { Metadata } from "next";
import { SignIn } from "@clerk/nextjs";
import AuthShell from "@/components/AuthShell";
import { pageAppearance } from "@/lib/clerk-appearance";

export const metadata: Metadata = { title: "Sign in · The Daily Fabrication" };

export default function SignInPage() {
  return (
    <AuthShell kicker="Readers' entrance" headline="The news you couldn't make up. We did.">
      <SignIn appearance={pageAppearance} />
    </AuthShell>
  );
}
