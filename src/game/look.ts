import { z } from "zod";

/**
 * How a citizen looks, built from parts in fixed catalogues. Colours are palette ids, never hex, so a look
 * written by the AI can only use colours that read well in the scene.
 */

/** Skin tones from light to dark. */
export const SKIN_TONES = {
  pale: "#f4d4bc",
  light: "#f0c6a0",
  warm: "#e6b08a",
  medium: "#d6a07a",
  olive: "#c98c68",
  tan: "#b47a54",
  brown: "#8d5a3b",
  deep: "#5e3b28",
} as const;

export const HAIR_COLORS = {
  black: "#1f1b1a",
  dark_brown: "#3a2a22",
  brown: "#6b4a3a",
  chestnut: "#8a5a3a",
  auburn: "#9c4a2e",
  ginger: "#c8703a",
  blonde: "#d9b46a",
  grey: "#a9a6a2",
  white: "#e2dfdb",
  blue: "#4a6fd1",
  pink: "#e57aa8",
} as const;

/** Clothes and accessories. The first six are the citizens' own colours from the HUD. */
export const CLOTH_COLORS = {
  red: "#e94447",
  blue: "#3b5da8",
  yellow: "#ffe245",
  sky: "#94cbf5",
  teal: "#03c8aa",
  orange: "#ff7430",
  white: "#f4f1ea",
  cream: "#e8dcc2",
  grey: "#9a9ca3",
  charcoal: "#4b4e57",
  black: "#26262b",
  navy: "#2b3a5c",
  denim: "#5577a0",
  khaki: "#c2a878",
  olive: "#6f7a45",
  green: "#4f9a5a",
  brown: "#7a5238",
  burgundy: "#8e2f45",
  plum: "#5a4e63",
  pink: "#f2a2b8",
  purple: "#7d5ba6",
  mustard: "#d9a634",
} as const;

export const HEIGHTS = ["short", "average", "tall"] as const;
export const BUILDS = ["slim", "average", "broad"] as const;
/** Silhouette: shoulders, waist and hips. */
export const SHAPES = ["masc", "fem", "neutral"] as const;
export const AGES = ["child", "young", "adult", "older"] as const;
export const HAIR_STYLES = ["bald", "buzz", "short", "side_part", "curly", "afro", "bob", "long", "ponytail", "bun", "braids", "mohawk"] as const;
export const FACIAL_HAIR = ["none", "stubble", "moustache", "beard"] as const;
export const HEADWEAR = ["none", "cap", "beanie", "headscarf", "beret"] as const;
/** A dress also covers the legs, so the bottom is not drawn. */
export const TOPS = ["tshirt", "shirt", "hoodie", "jacket", "blouse", "jumper", "dress"] as const;
export const PATTERNS = ["plain", "stripes"] as const;
export const BOTTOMS = ["trousers", "jeans", "shorts", "skirt"] as const;
export const SHOES = ["trainers", "boots", "smart", "sandals"] as const;
export const ACCESSORIES = ["glasses", "sunglasses", "earrings", "headphones", "backpack", "bag", "scarf"] as const;

type Keys<T extends object> = [keyof T & string, ...(keyof T & string)[]];
const keys = <T extends object>(o: T) => Object.keys(o) as Keys<T>;

const skin = z.enum(keys(SKIN_TONES));
const hairColor = z.enum(keys(HAIR_COLORS));
const cloth = z.enum(keys(CLOTH_COLORS));

export const citizenLookSchema = z.object({
  body: z.object({ height: z.enum(HEIGHTS), build: z.enum(BUILDS), shape: z.enum(SHAPES), age: z.enum(AGES) }),
  skin,
  hair: z.object({ style: z.enum(HAIR_STYLES), color: hairColor, facial: z.enum(FACIAL_HAIR) }),
  headwear: z.object({ kind: z.enum(HEADWEAR), color: cloth }),
  top: z.object({ kind: z.enum(TOPS), color: cloth, pattern: z.enum(PATTERNS) }),
  bottom: z.object({ kind: z.enum(BOTTOMS), color: cloth }),
  shoes: z.object({ kind: z.enum(SHOES), color: cloth }),
  accessories: z.object({
    items: z
      .array(z.enum(ACCESSORIES))
      .max(4)
      .refine((a) => new Set(a).size === a.length, "accessories repeat"),
    color: cloth,
  }),
});

export type CitizenLook = z.infer<typeof citizenLookSchema>;
export type SkinTone = keyof typeof SKIN_TONES;
export type HairColor = keyof typeof HAIR_COLORS;
export type ClothColor = keyof typeof CLOTH_COLORS;
export type Accessory = (typeof ACCESSORIES)[number];
