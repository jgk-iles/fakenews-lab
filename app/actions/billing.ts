"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@clerk/nextjs/server";
import { stripe } from "@/lib/stripe";
import { getStripeCustomerId } from "@/lib/db";

export async function openBillingPortal() {
  const { userId } = await auth();
  if (!userId) throw new Error("not signed in");

  const customerId = await getStripeCustomerId(userId);
  if (!customerId) throw new Error("no Stripe customer for this user");

  const origin = (await headers()).get("origin") ?? "http://localhost:3000";

  const portalSession = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: `${origin}/account`,
  });

  redirect(portalSession.url!);
}
