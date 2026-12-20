/** Canonical public origin. Override per environment with NEXT_PUBLIC_SITE_URL. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://claude-hero-test-akler-stone.vercel.app").replace(
  /\/+$/,
  "",
);

export const SITE_TITLE = "The Akler Residence | Akler & Stone";
export const SITE_DESCRIPTION =
  "Walk through The Akler Residence by Akler & Stone: a scroll-driven 3D tour from blueprint to a finished luxury apartment complex with lounge, gym, heated lap pool, Nordic sauna and a show apartment.";
