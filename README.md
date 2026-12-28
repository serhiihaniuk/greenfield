# Greenfield · Algorithm Studio

A visual interview workbench: step through a verified algorithm, predict a real decision, then compare your reasoning with the state and exact line that executed.

**First session:** open `/lessons/word-break` and trace the *Greedy Trap* preset. Can **abcd** be split using **abc**, **ab** and **cd**? Watch which prefix boundaries stay reachable. Choose **Predict** to make a decision before revealing it, and **Study map** to pick the next lesson or revisit a miss.

- Ten interactive lessons across dynamic programming, traversal, and maintaining an invariant. Every lesson accepts custom input and uses the same verification gate as ordinary playback.
- Predictions are derived from the active input, not preset answer keys. Some trivial runs (such as the empty string) have no meaningful prediction.
- **Pin current step** bookmarks a frame for the exact lesson, approach and input. Results and preferences stay in this browser; no login, sync, network model or paid service.
- Desktop Studio: navigate the curriculum, select a case, inspect the invariant and live source, vary playback speed, or use **Focus** to expand the mechanism. Source wraps long lines by default; toggle wrapping for horizontal inspection. Arrays expose real state deltas, trees dock their worklist/output, graph and grid use their queue, and recursion has an adjacent execution aid.
- On a phone, switch between **Trace**, **Code & state**, and (where applicable) **Context**. Scene jump buttons reach the related visual docks without advancing the frame. The **Case** and input controls edit the example; **…** opens additional actions.

## Run locally

```sh
npm ci
npm run dev
```

Validation: `npm run test:unit`, `npm run lint`, `npm run typecheck`, `npm run build`, and `npm run test:e2e` (`npx playwright install chromium` first). Run `npm run smoke:build` after building to exercise all ten routes and author audit against the production output. Set `GREENFIELD_SCREENSHOTS` to an output directory for desktop and phone examples. An existing Chromium executable may be selected with `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.

## Architecture and authoring


This folder is the standalone workspace for the new algorithm visualization app.

This app is a dark, desktop-first, visualization-heavy study tool for hard problems.
It is built for the moment when the learner is stuck and needs step-by-step visual execution, narration, and code synchronization.
The shell and controls system should be built with `shadcn/ui` on the `base-nova` preset.

Start here:
- `AGENTS.md` - new-chat entrypoint and operating summary
- `CODEX.md` - Codex operating rules for this workspace
- `PROJECT_CONTEXT.md` - what the old product was, what the new app should feel like, current status
- `docs/VISUALIZATION_FIRST_ARCHITECTURE.md` - target product and technical architecture
- `docs/PRIMITIVE_SYSTEM_SPEC.md` - canonical primitive anatomy, pointer system, semantic states, and composition rules
- `docs/PRIMITIVE_VISUAL_SPEC.md` - canonical visual grammar for primitive sizing, spacing, orientation, and continuity
- `docs/RUNTIME_PLAYER_SPEC.md` - runtime, playback, synchronization, and author-mode contract
- `docs/BOOTSTRAP_SPEC.md` - exact project initialization commands and setup checks
- `docs/VISUALIZATION_CREATION_PROTOCOL.md` - exact workflow for creating a new lesson or skill-driven visualization
- `plans/IMPLEMENTATION_PLAN.md` - execution plan for the rebuild

This workspace is intended to stand on its own as the real project.
Ten verified lessons share the same trace, projection, and playback system. Each can be explored at your own pace or practiced with prediction checkpoints; the author audit and golden fixtures guard the visual contract.
