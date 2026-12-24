/**
 * The app's fonts, served from the repo (app/fonts, from @fontsource, SIL
 * Open Font License) instead of downloaded from Google at build time: a
 * Google Fonts hiccup used to fail the whole Vercel build.
 */
import localFont from "next/font/local";

export const montserrat = localFont({
  src: [
    { path: "../app/fonts/montserrat-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../app/fonts/montserrat-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../app/fonts/montserrat-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../app/fonts/montserrat-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "../app/fonts/montserrat-latin-800-normal.woff2", weight: "800", style: "normal" },
    { path: "../app/fonts/montserrat-latin-900-normal.woff2", weight: "900", style: "normal" },
  ],
  display: "swap",
});

/** Condensed display face for the dashboard's big headline (--font-display). */
export const anton = localFont({
  src: "../app/fonts/anton-latin-400-normal.woff2",
  weight: "400",
  variable: "--font-display",
  display: "swap",
});

/** Script face for the sidebar's "Build a Safer Tomorrow" (--font-script). */
export const dancingScript = localFont({
  src: "../app/fonts/dancing-script-latin-600-normal.woff2",
  weight: "600",
  variable: "--font-script",
  display: "swap",
});

/** Phone app (components/mobile/MobileArt.tsx): the mock-ups' typefaces. */
export const poppins = localFont({
  src: [
    { path: "../app/fonts/poppins-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../app/fonts/poppins-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../app/fonts/poppins-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../app/fonts/poppins-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  preload: false,
});

export const googleSans = localFont({
  src: [
    { path: "../app/fonts/google-sans-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../app/fonts/google-sans-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../app/fonts/google-sans-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../app/fonts/google-sans-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  preload: false,
});

export const barlowCondensed = localFont({ src: "../app/fonts/barlow-condensed-latin-700-normal.woff2", weight: "700", display: "swap", preload: false });
