/** Canonical public origin. Override per environment with NEXT_PUBLIC_SITE_URL. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://claude-hero-test-akler-stone.vercel.app").replace(
  /\/+$/,
  "",
);

export const SITE_TITLE = "Akler & Stone | Shaping Spaces That Endure";
export const SITE_DESCRIPTION =
  "Akler & Stone is an independent architecture studio in Cape Town and Aarau. Explore an interactive isometric wireframe city and featured projects.";
