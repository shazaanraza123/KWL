/**
 * Colorways. EDIT HERE ONLY: add, remove or rename an entry and the whole site
 * (picker, 3D belt, signup, contact form) follows. Hex sampled from the renders in reference/.
 *
 * a / b   the two leather faces (side A out by default)
 * hw      buckle + keeper finish (never changes when the belt flips)
 * edge    painted edge color: strap edges and the dark ring inside every star cutout
 */
export type SideFace = { n: string; c: string };

export type Colorway = {
  id: string;
  name: string;
  a: SideFace;
  b: SideFace;
  hw: string;
  hwName: string;
  edge: string;
};

export const COLORWAYS: readonly Colorway[] = [
  {
    id: "01",
    name: "BLACK / RED",
    a: { n: "BLACK", c: "#1E1E1E" },
    b: { n: "RED", c: "#B2141B" },
    hw: "#191919",
    hwName: "MATTE BLACK",
    // dark grey, not black: lit by the edge light it outlines the strap and cutouts
    edge: "#2A2A2A",
  },
  {
    id: "02",
    name: "TAUPE / LIGHT BROWN",
    a: { n: "TAUPE", c: "#A38770" },
    b: { n: "LIGHT BROWN", c: "#CDB596" },
    hw: "#CBB69F",
    hwName: "CHAMPAGNE",
    edge: "#4A3A2C",
  },
  {
    id: "03",
    name: "OLIVE / BROWN",
    a: { n: "OLIVE", c: "#66634A" },
    b: { n: "BROWN", c: "#513D2E" },
    hw: "#191919",
    hwName: "MATTE BLACK",
    edge: "#0A0A0A",
  },
  {
    id: "04",
    name: "BONE / YELLOW",
    // bone from reference/v2/colorways/01_black_red_coils.jpg (right belt); yellow is mustard, not orange
    a: { n: "BONE", c: "#E8D4C5" },
    b: { n: "YELLOW", c: "#D99414" },
    hw: "#191919",
    hwName: "MATTE BLACK",
    edge: "#141414",
  },
];

/** Page background, also the 3D clear color. */
export const PAGE_BG = "#0D0D0D";

export type Side = "a" | "b";
export type BeltView = "closed" | "flat";
