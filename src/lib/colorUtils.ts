export const NAMED_COLOR_HEX_MAP: Record<string, string> = {
  black: "#000000",
  noir: "#181716",
  white: "#FFFFFF",
  alabaster: "#FAFAF8",
  ivory: "#F5F2EB",
  cream: "#F5F2EB",
  navy: "#1E2A38",
  indigo: "#1E2A38",
  beige: "#D4C5B0",
  sand: "#D4C5B0",
  oatmeal: "#D4C5B0",
  camel: "#B08968",
  tan: "#B08968",
  khaki: "#C3B091",
  taupe: "#8B8589",
  olive: "#3B4A3F",
  forest: "#3B4A3F",
  green: "#2E5A36",
  charcoal: "#292624",
  grey: "#808080",
  gray: "#808080",
  "flannel grey": "#4A4642",
  silver: "#C0C0C0",
  brown: "#5C4033",
  espresso: "#332219",
  mocha: "#4A3935",
  burgundy: "#4A2027",
  terracotta: "#8C4F3B",
  red: "#B91C1C",
  blue: "#1D4ED8",
  denim: "#2B4257",
  pink: "#E8B4B8",
  rose: "#A77B72",
  gold: "#D4AF37",
};

/**
 * Normalizes a hex string (#RGB, #RRGGBB, RGB, RRGGBB) or known named color
 * to uppercase #RRGGBB format. Returns null for unrecognized values.
 */
export function normalizeHexColor(input: string | null | undefined): string | null {
  if (!input || typeof input !== "string") {
    return null;
  }

  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }

  const name = trimmed.toLowerCase();
  if (Object.hasOwn(NAMED_COLOR_HEX_MAP, name)) {
    return NAMED_COLOR_HEX_MAP[name];
  }

  const withoutHash = trimmed.startsWith("#") ? trimmed.slice(1) : trimmed;

  if (/^[0-9a-fA-F]{3}$/.test(withoutHash)) {
    const expanded = withoutHash
      .split("")
      .map((ch) => ch + ch)
      .join("")
      .toUpperCase();
    return `#${expanded}`;
  }

  if (/^[0-9a-fA-F]{6}$/.test(withoutHash)) {
    return `#${withoutHash.toUpperCase()}`;
  }

  return null;
}
