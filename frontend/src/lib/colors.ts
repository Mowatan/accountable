import type { Stage } from "../api/types";

// The brand tokens as plain values, for chart SVG attributes that can't read CSS variables.
// Keep in step with styles/tokens.css.
export const COLORS = {
  ink: "#073B4C",
  inkMuted: "rgba(7, 59, 76, 0.72)",
  inkFaint: "rgba(7, 59, 76, 0.45)",
  line: "rgba(7, 59, 76, 0.10)",
  primary: "#06D6A0",
  primaryText: "#037D5E",
  secondary: "#FFC145",
  tertiary: "#F78C6B",
  info: "#118AB2",
  alert: "#EF476F",
  won: "#04A57B",
  lost: "#A3B7BD", // Midnight at 35% over white, as a solid color so bars don't blend
};

export const STAGE_HEX: Record<Stage, string> = {
  new: COLORS.primary,
  qualified: COLORS.secondary,
  proposal: COLORS.tertiary,
  negotiation: COLORS.info,
  won: COLORS.won,
  lost: COLORS.lost,
};
