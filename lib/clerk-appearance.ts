import type { ComponentProps } from "react";
import type { ClerkProvider } from "@clerk/nextjs";

type Appearance = NonNullable<ComponentProps<typeof ClerkProvider>["appearance"]>;

/**
 * Clerk's components styled with the site's own tokens from globals.css.
 *
 * Variables point at the CSS custom properties rather than hex values, so dark
 * mode follows the site's `prefers-color-scheme` block with no second theme.
 * Applied once on <ClerkProvider>, so the sign-in/up pages, the UserButton
 * popover and the account modal all match.
 */
export const appearance: Appearance = {
  variables: {
    colorPrimary: "var(--ink)",
    colorPrimaryForeground: "var(--paper)",
    colorDanger: "var(--accent)",
    colorSuccess: "var(--pill-on-ink)",
    colorForeground: "var(--ink)",
    colorMutedForeground: "var(--ink-soft)",
    colorMuted: "var(--paper)",
    colorBackground: "var(--paper-raised)",
    colorInput: "var(--paper-raised)",
    colorInputForeground: "var(--ink)",
    // Clerk draws borders at 11-28% opacity of this, so a mid tone lands
    // close to the site's --rule once faded. (The code boxes are "locked"
    // elements and ignore `elements` overrides, so this is the only lever.)
    colorBorder: "var(--ink-faint)",
    colorNeutral: "var(--ink)",
    colorRing: "var(--ink-faint)",
    colorShadow: "transparent",
    fontFamily: "var(--sans)",
    fontFamilyButtons: "var(--sans)",
    borderRadius: "3px",
  },
  options: {
    socialButtonsVariant: "blockButton",
    socialButtonsPlacement: "top",
    logoPlacement: "none",
    unsafe_disableDevelopmentModeWarnings: true,
  },
  elements: {
    headerTitle: {
      fontFamily: "var(--serif)",
      fontSize: "1.6rem",
      fontWeight: 700,
      letterSpacing: "-0.015em",
    },
    headerSubtitle: { color: "var(--ink-soft)" },
    formButtonPrimary: {
      fontWeight: 600,
      boxShadow: "none",
      "&::after": { display: "none" }, // Clerk's sheen gradient
      "&:hover": { backgroundColor: "var(--accent)" },
    },
    socialButtonsBlockButton: {
      minHeight: "2.6rem",
      border: "1px solid var(--rule)",
      boxShadow: "none",
      "&:hover": { borderColor: "var(--ink-faint)", backgroundColor: "var(--paper)" },
    },
    // Inputs are outlined with box-shadow, not border.
    formFieldInput: {
      boxShadow: "0 0 0 1px var(--rule)",
      "&:focus": { boxShadow: "0 0 0 1.5px var(--ink-faint)" },
    },
    footerActionLink: {
      color: "var(--accent)",
      fontWeight: 600,
      "&:hover": { color: "var(--accent)" },
    },
    dividerLine: { backgroundColor: "var(--rule)" },
    // Modal: a plain bordered sheet of paper over a dimmed page.
    modalBackdrop: {
      backgroundColor: "rgba(22, 19, 15, 0.5)",
      backdropFilter: "blur(2px)",
      alignItems: "center",
    },
    cardBox: {
      border: "1px solid var(--rule)",
      borderTop: "3px solid var(--ink)",
      borderRadius: "4px",
      boxShadow: "0 28px 70px -24px rgba(0, 0, 0, 0.45)",
    },
    card: { boxShadow: "none", border: 0 },
    footer: { background: "var(--paper)", borderTop: "1px solid var(--rule)" },
  },
};

/**
 * Extra rules for the full-page sign-in/up: Clerk's card chrome is dropped so
 * the form sits directly on the page, like any other part of the site. The
 * header stays (left-aligned) because later steps use it to say what's next,
 * e.g. "Check your email".
 */
export const pageAppearance: Appearance = {
  options: { ...appearance.options },
  elements: {
    ...appearance.elements,
    rootBox: { width: "100%" },
    cardBox: {
      width: "100%",
      maxWidth: "none",
      boxShadow: "none",
      border: 0,
      borderTop: 0,
      borderRadius: 0,
      background: "transparent",
    },
    card: {
      padding: 0,
      boxShadow: "none",
      border: 0,
      background: "transparent",
    },
    header: { alignItems: "flex-start", textAlign: "left" },
    headerSubtitle: { textAlign: "left" },
    identityPreview: { justifyContent: "flex-start" },
    otpCodeField: { alignItems: "flex-start" },
    otpCodeFieldInputs: { justifyContent: "flex-start" },
    otpCodeFieldInputContainer: { justifyContent: "flex-start" },
    formResendCodeLink: { alignSelf: "flex-start" },
    headerTitle: {
      fontFamily: "var(--serif)",
      fontSize: "clamp(1.8rem, 4vw, 2.3rem)",
      fontWeight: 700,
      letterSpacing: "-0.02em",
      lineHeight: 1.15,
    },
    footer: {
      background: "transparent",
      borderTop: "1px solid var(--rule)",
      marginTop: "1.4rem",
      "& > div:first-of-type": { paddingInline: 0 },
    },
  },
};

/**
 * Copy in the paper's voice. Clerk's defaults name the Clerk application
 * ("…to continue to fakenews-lab"), so every step that does is overridden.
 */
const CONTINUE = "to continue to The Daily Fabrication";

export const localization = {
  signIn: {
    start: {
      title: "Welcome back",
      titleCombined: "Welcome back",
      subtitle: "Pick up where you left off.",
      subtitleCombined: "Pick up where you left off.",
      actionText: "New here?",
      actionLink: "Create a free account",
    },
    password: { subtitle: CONTINUE },
    passkey: { subtitle: CONTINUE },
    emailCode: { subtitle: CONTINUE },
    emailLink: { subtitle: CONTINUE },
  },
  signUp: {
    start: {
      title: "Create your free account",
      titleCombined: "Create your free account",
      subtitle: "One tap with an account you already have.",
      subtitleCombined: "One tap with an account you already have.",
      actionText: "Already a reader?",
      actionLink: "Sign in",
    },
    emailCode: { subtitle: CONTINUE },
    emailLink: { subtitle: CONTINUE },
    continue: { subtitle: CONTINUE },
  },
  dividerText: "or use your email",
  // With three providers Clerk shortens labels to just "Google"; stacked
  // full-width buttons have room for the full phrase.
  socialButtonsBlockButtonManyInView: "Continue with {{provider|titleize}}",
};
