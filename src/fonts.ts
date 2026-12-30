import { loadFont } from "@remotion/google-fonts/Nunito";

/**
 * Nunito is a bold, rounded sans-serif that matches the tactile sticker look.
 * `@remotion/google-fonts` self-hosts the font so renders are deterministic
 * and work offline without a network request at render time.
 */
const { fontFamily } = loadFont("normal", {
  weights: ["700", "800"],
  subsets: ["latin"],
});

export { fontFamily };
