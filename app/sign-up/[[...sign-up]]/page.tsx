import type { Metadata } from "next";
import { SignUp } from "@clerk/nextjs";
import AuthShell from "@/components/AuthShell";
import { pageAppearance } from "@/lib/clerk-appearance";

export const metadata: Metadata = { title: "Join · The Daily Fabrication" };

export default function SignUpPage() {
  return (
    <AuthShell kicker="Join the readership" headline="Ten seconds to an account. No password required.">
      <SignUp appearance={pageAppearance} />
    </AuthShell>
  );
}
