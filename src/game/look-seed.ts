import { CLOTH_COLORS, SKIN_TONES, type Accessory, type CitizenLook, type ClothColor, type HairColor } from "./look";

/** mulberry32: small, fast and deterministic, so the same seed always gives the same citizen. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Weights<T extends string> = Partial<Record<T, number>>;

/**
 * A plausible look mixed from the catalogues: hair, clothes and accessories are weighted by age and
 * silhouette (greys for older people, dresses and skirts mostly with a feminine silhouette, beards only on adults).
 */
export function lookFromSeed(seed: number): CitizenLook {
  const r = rng(seed);
  const pick = <T extends string>(w: Weights<T>): T => {
    const entries = Object.entries(w) as [T, number][];
    let x = r() * entries.reduce((s, [, n]) => s + n, 0);
    for (const [k, n] of entries) if ((x -= n) < 0) return k;
    return entries[entries.length - 1][0];
  };
  const any = <T extends string>(o: Record<T, unknown>): T => pick(Object.fromEntries(Object.keys(o).map((k) => [k, 1])) as Weights<T>);
  const chance = (p: number) => r() < p;

  const age = pick({ child: 1, young: 3, adult: 3.5, older: 2.5 });
  const shape = pick({ masc: 4.5, fem: 4.5, neutral: 1 });
  const fem = shape === "fem";
  const masc = shape === "masc";
  const skin = any(SKIN_TONES);
  const darkSkin = skin === "brown" || skin === "deep" || skin === "tan";

  const natural: Weights<HairColor> = darkSkin
    ? { black: 6, dark_brown: 3, brown: 1 }
    : { black: 2, dark_brown: 3, brown: 3, chestnut: 2, auburn: 1, ginger: 0.6, blonde: 1.5 };
  const hairColor: HairColor =
    age === "older" ? pick({ grey: 4, white: 3, dark_brown: 0.5, brown: 0.5 }) : age === "young" && chance(0.12) ? pick({ blue: 1, pink: 1 }) : age === "adult" && chance(0.2) ? "grey" : pick(natural);

  const style = pick(
    masc
      ? { bald: age === "older" || age === "adult" ? 2 : 0, buzz: 2, short: 4, side_part: 3, curly: 2, afro: darkSkin ? 2 : 0.3, mohawk: age === "young" ? 1 : 0, ponytail: 0.4, long: 0.4 }
      : fem
        ? { bob: 3, long: 4, ponytail: 3, bun: age === "older" ? 4 : 2, braids: darkSkin ? 2 : 0.6, curly: 2, afro: darkSkin ? 2 : 0.3, short: age === "older" ? 3 : 1, buzz: 0.3 }
        : { buzz: 2, short: 3, curly: 2, bob: 2, mohawk: 1, afro: 1, side_part: 1, ponytail: 1 },
  );
  const facial = masc && age !== "child" && age !== "young" ? pick({ none: 4, stubble: 2, moustache: 1, beard: 2.5 }) : masc && age === "young" ? pick({ none: 6, stubble: 1 }) : "none";

  const kind = pick({ none: 12, cap: age === "young" || age === "child" ? 2 : 0.6, beanie: 1.2, headscarf: fem && age !== "child" ? 1.2 : 0, beret: age === "older" ? 1.5 : 0.3 });
  const headwear = { kind, color: any(CLOTH_COLORS) };

  const top = pick(
    age === "child"
      ? { tshirt: 4, hoodie: 3, jumper: 2, dress: fem ? 2 : 0 }
      : { tshirt: 4, shirt: 3, hoodie: age === "young" ? 3 : 1, jacket: 2.5, jumper: age === "older" ? 4 : 2, blouse: fem ? 3 : 0, dress: fem ? 2.5 : 0 },
  );
  const bottom = pick({ trousers: age === "older" ? 5 : 3, jeans: age === "older" ? 1 : 4, shorts: age === "child" ? 3 : 1, skirt: fem ? 3 : 0.2 });
  const shoes = pick({ trainers: age === "older" ? 1 : 5, boots: 2, smart: age === "older" ? 4 : 1.5, sandals: 1 });

  const items = new Set<Accessory>();
  for (let i = 0, n = [0, 0, 0, 1, 1, 1, 1, 2, 2, 3][Math.floor(r() * 10)]; i < n; i++)
    items.add(
      pick<Accessory>({
        glasses: age === "older" ? 5 : 2,
        sunglasses: age === "child" ? 0.3 : 1,
        earrings: fem ? 3 : 0.6,
        headphones: age === "young" ? 3 : 0.6,
        backpack: age === "young" || age === "child" ? 3 : 1,
        bag: age === "child" ? 0 : 2,
        scarf: 1.5,
      }),
    );
  if (items.has("glasses") && items.has("sunglasses")) items.delete("sunglasses");

  const colour = (w?: Weights<ClothColor>) => (w ? pick(w) : any(CLOTH_COLORS));
  const neutralCloth: Weights<ClothColor> = { black: 2, charcoal: 2, navy: 2, grey: 1, khaki: 1, brown: 1, olive: 1, plum: 0.5, cream: 0.5 };
  return {
    body: { height: pick({ short: 1, average: 2, tall: 1 }), build: pick({ slim: 1, average: 2, broad: 1 }), shape, age },
    skin,
    hair: { style, color: hairColor, facial },
    headwear,
    top: { kind: top, color: colour(), pattern: chance(0.2) ? "stripes" : "plain" },
    bottom: { kind: bottom, color: bottom === "jeans" ? colour({ denim: 5, navy: 2, black: 2, grey: 1 }) : colour(neutralCloth) },
    shoes: { kind: shoes, color: shoes === "trainers" ? colour({ white: 4, black: 2, grey: 1, red: 0.5, blue: 0.5 }) : colour({ black: 3, brown: 3, charcoal: 1, khaki: 1 }) },
    accessories: { items: [...items], color: colour() },
  };
}
