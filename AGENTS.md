# lleida en joc

A browser game about living together in Lleida's public spaces, built for La Paeria's "Convivència en joc" challenge at HackEPS 2026. The player is the city council: each situation is a conflict at a real place rebuilt in 3D from Catastro and OpenStreetMap data, the player picks or writes a decision, and the citizens involved react in character through a language model. Decisions stay in the city's state and shape later rounds, which the model writes once the handcrafted season is over.

Stack: React 19, three.js through @react-three/fiber, Tailwind with shadcn primitives, zustand, zod; a Hono server for the API and the model calls. pnpm only.

## Commands

- `pnpm dev`: Vite on 5173, proxying `/api` to 8787.
- `pnpm server`: the API on 8787. Needs `OPENROUTER_API_KEY`; without it, preset decisions fall back to stored reactions and typed decisions fail.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`: all three must pass before a PR. CI runs the same three.
- `pnpm bake [place-id]`: rebuilds `public/scenes/<id>.json` from Catastro, OpenStreetMap and ICGC terrain.
- `pnpm exec tsx scripts/gen-fallbacks.ts [--all]`: writes the stored reactions for the season's preset decisions (needs `OPENROUTER_API_KEY`).
- Open the game with `?dev` for the dev tools: free camera, every place, the citizen look editor.

## Environment

| Variable | Use |
|---|---|
| `OPENROUTER_API_KEY` | every model call |
| `MODEL_REACT`, `MODEL_GENERATE`, `MODEL_REPORT`, `MODEL_CHAT` | model per job, default `google/gemini-3.8-flash` |
| `REASONING_EFFORT` | reasoning effort sent with each call, default `minimal` |
| `TYPESAFE_API_KEY` | optional; prices typed decisions with Jev when set |
| `VITE_DEMO_MODE=1` | build-time; always use stored reactions |
| `PORT` | API port, default 8787 |

## Layout

`pnpm lint` enforces the layer boundaries, bans import cycles and caps source files at 300 lines. Split a file by responsibility before it reaches the cap; never raise the cap or disable the rule for a file.

- `src/game/`: rules, data, types and zod schemas, shared with the server. No React, three.js or DOM. `store.ts` is the only place game state changes.
- `src/ui/`: the DOM overlay. `src/scene/`: the 3D view. They never import each other and talk through the store. The scene may set view state (focus, selection); game decisions come from the UI.
- `src/components/ui/`: shadcn primitives with no game knowledge. `src/api.ts`: the only browser code that calls the server.
- `server/`: the API and model calls. It imports from `src/game/` only. Prompts live in `server/prompts/`.
- `scripts/`: the bake and fallback scripts above. Only scripts that stay useful belong here, each with a header saying what it does and how to run it.

Data belongs to its owner table, never as a special case in shared code:

- A situation: `src/game/situations.ts` (the handcrafted season), with options built from measures in `src/game/measures.ts`.
- A citizen: their id in `CITIZEN_IDS` (`src/game/types.ts`), their card and look in `src/game/citizens.ts`, their interests in `src/game/interests.ts`, their persona in `server/prompts/personas.ts`, and any role prop in `src/scene/citizen-props.tsx`.
- A place: `src/game/places.ts` (facts drive its starting indicators), then `pnpm bake <id>`; its modelled landmarks go under `src/scene/landmarks/`.

## Rules that are easy to miss

- Every preset decision in the season has a stored reaction in `src/game/fallbacks.json`, and a test fails without one. Changing a season option means regenerating its fallback and reading the quotes before committing.
- Bump the persisted store `version` in `src/game/store.ts` whenever the cast, the season or the shape of the city state changes, or old saves load broken.
- Player-facing text is Catalan and lowercase. Code, comments and commit messages are English.
- The model never prices anything: measures cost what the catalogue says, and generated ones pick a tier that the code turns into a price.

## Workflow

- `main` is protected. Work on a branch, open a pull request, and merge once CI passes.
- Merging to `main` deploys to production: `.github/workflows/deploy.yml` builds the image, pushes it to GHCR and triggers the Coolify app. A new required environment variable goes into Coolify before the PR that needs it is merged.
