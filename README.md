<p align="center">
  <img src="docs/illa.png" alt="la plaça de sant joan de lleida reconstruïda en 3d sobre una illa" width="360">
</p>

<h1 align="center">lleida en joc</h1>

<p align="center">un joc sobre la convivència als espais públics de lleida.<br>hackeps 2026, repte «convivència en joc» de la paeria.</p>

<p align="center"><a href="https://convivencia.joeltaylor.business">juga-hi</a></p>

fas de govern municipal. cada situació és un conflicte real en un lloc de lleida, reconstruït en 3d a partir del cadastre i d'openstreetmap: terrasses que ocupen la vorera, gossos deslligats al parc, una colònia de gats en un solar. tries una proposta o escrius la teva decisió, i els veïns afectats hi reaccionen amb la seva veu. el que decideixes es queda a la ciutat i condiciona les rondes següents, que escriu un model de llenguatge.

## com s'executa

```sh
pnpm install
pnpm server   # api a :8787, necessita OPENROUTER_API_KEY
pnpm dev      # joc a :5173
```

sense clau, les propostes predefinides funcionen amb reaccions desades. afegeix `?dev` a l'url per a les eines de desenvolupament.

## scripts

- `pnpm bake [lloc]` regenera l'escena 3d dels llocs a `public/scenes/`.
- `pnpm exec tsx scripts/gen-fallbacks.ts [--all]` escriu les reaccions desades de les propostes predefinides.

## dades

edificis de la direcció general del cadastre, carrers i elements © els col·laboradors d'openstreetmap (odbl), relleu de l'institut cartogràfic i geològic de catalunya.

## llicència

gpl-3.0 o posterior. vegeu [license](LICENSE).
