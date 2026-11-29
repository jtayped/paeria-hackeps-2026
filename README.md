<p align="center">
  <img src="docs/illa.png" alt="La plaça de Sant Joan de Lleida reconstruïda en 3D sobre una illa" width="640">
</p>

<h1 align="center">lleida en joc</h1>

<p align="center">Un joc sobre la convivència als espais públics de Lleida.<br>HackEPS 2026, repte «Convivència en joc» de La Paeria.</p>

<p align="center"><a href="https://convivencia.joeltaylor.business">Juga-hi</a></p>

Fas de govern municipal. Cada situació és un conflicte real en un lloc de Lleida, reconstruït en 3D a partir del Cadastre i d'OpenStreetMap: terrasses que ocupen la vorera, gossos deslligats al parc, una colònia de gats en un solar. Tries una proposta o escrius la teva decisió, i els veïns afectats hi reaccionen amb la seva veu. El que decideixes es queda a la ciutat i condiciona les rondes següents, que escriu un model de llenguatge.

## Com s'executa

```sh
pnpm install
pnpm server   # API a :8787, necessita OPENROUTER_API_KEY
pnpm dev      # joc a :5173
```

Sense clau, les propostes predefinides funcionen amb reaccions desades. Afegeix `?dev` a l'URL per a les eines de desenvolupament.

## Scripts

- `pnpm bake [lloc]` regenera l'escena 3D dels llocs a `public/scenes/`.
- `pnpm exec tsx scripts/gen-fallbacks.ts [--all]` escriu les reaccions desades de les propostes predefinides.

## Dades

Edificis de la Direcció General del Cadastre, carrers i elements © els col·laboradors d'OpenStreetMap (ODbL), relleu de l'Institut Cartogràfic i Geològic de Catalunya.

## Llicència

GPL-3.0 o posterior. Vegeu [LICENSE](LICENSE).
