# Visualization-First Architecture

## Purpose

This document defines the target product and technical architecture for the greenfield rebuild.

It is a from-scratch system design for the real app workspace.
There is no dependency on another repo or on preserving an older implementation.

## Product Job

This app exists for one moment:

- the learner is stuck
- whiteboard reasoning broke down
- normal explanations are not enough
- the algorithm must be made concrete, step by step, with no ambiguity

So the product is not a general algorithm education site.
It is a visualization system for when normal explanations fail.

## Product Shape

The app should feel like a focused study instrument, not a content website.

On desktop, the default lesson experience should look like:

- compact identity, problem statement and case/approach controls
- a persistent, collapsible curriculum rail with actual local practice evidence
- one dominant central visualization scene, with related execution objects docked by mechanism rather than centered as unrelated tiny panels
- a right-hand execution inspector with the active step, invariant, synchronized source, and relevant state
- a precise fixed transport with scrubbing, playback speed, and frame pin
- optional Focus to expand the scene and a study map/problem selector for navigation
- dark-first, light-accessible theme, low chrome, and minimal wasted space

A learner opening a lesson should immediately understand:

- what changed
- why it changed
- what is waiting now
- what code line is active
- what the broader execution picture looks like

Synchronized views should not feel like unrelated panels.
They should feel like technical drawings of the same execution state from
different angles.

Only true execution aids belong in auxiliary panels.
For the current product, that means recursive call stacks and memo tables.
Arrays, queues, deques, heaps, graphs, trees, and output sequences are stage-core
views and should stay in the main visualization window whenever they explain the step.
Matrix-based graph problems should use a first-class grid family instead of being
flattened into arrays or redrawn as abstract node-link graphs.

For those lessons, the board is the world.
The queue or stack explains traversal through that world, but the grid remains
the primary spatial truth.

## Core Constraints

### Visualization-first

The learner comes for the visualization, not the prose.
The visualization canvas is the page.
Everything else is supporting infrastructure.

### AI-driven authoring

The first artifact is usually AI-generated.
The architecture must assume first-pass output is often wrong.
The learner cannot be the primary validator because they are using the product at the point of confusion.

### Verification-gated trust

The system must make it hard to ship a lesson that looks convincing but is semantically wrong.
Correctness must be checked before trust is asked from the learner.

### Pedagogical integrity

Algorithmic correctness is necessary but not sufficient.
A lesson can still fail as a teaching artifact even when the algorithm output is right.

The system must block lessons that:

- skip learner-visible micro-steps
- hide important state transitions
- collapse multiple visual changes into one frame
- lose waiting relationships or return relationships
- make the active object or code line visually ambiguous

## Frontend Platform Decision

The greenfield app should be bootstrapped as a **Vite React TypeScript app**.

Use `shadcn/ui` from the start for the non-visualization UI layer.
That means:

- bootstrap the workspace with the `vite` template through the `shadcn` CLI
- use `shadcn/ui` for shell, controls, forms, overlays, panels, tabs, and utility UI
- keep algorithm visualization primitives custom and domain-specific
- do not try to force core data-structure visuals into generic `shadcn` components

`shadcn/ui` is the application UI system.
It is not the visualization primitive system.

## Technology Stack

### Core app platform

- package manager: `npm`
- bundler and dev server: `Vite`
- framework: `React 19`
- language: `TypeScript 5`
- routing: `React Router 7`

### UI and styling

- `Tailwind CSS v4`
- `shadcn/ui` with the Base UI-backed `base-nova` style
- `Base UI` primitives through `shadcn/ui`
- `lucide-react` for iconography
- CSS variables for semantic design tokens

### Visualization rendering

- `React DOM` for nodes, cells, cards, stacks, tables, and overlays
- `SVG` overlay layer for edges, arrows, connectors, and graph links
- `motion` / `motion/react` for node movement, color transitions, pointer motion, fades, and layout animations
- native `ResizeObserver` for measured layouts where node dimensions affect positioning

### State and data modeling

- pure TypeScript modules for lesson definitions, tracing, projection, and verification
- `Zustand` for player runtime state and author-mode inspection state
- route and dialog shell state kept local to the shell boundary unless it needs persistence or cross-surface coordination
- `Zod` for lesson schema validation, preset parsing, and custom input parsing

## Navigation Model

Lesson identity should be path-based.

Rules:

- `/lessons/:slug` names what lesson the learner is studying
- the URL is the only source of truth for active lesson identity
- secondary lesson state such as approach or preset may layer on as query params later
- selecting a lesson should navigate, not mutate a parallel lesson-selection store
- invalid lesson slugs should redirect to the default registry lesson rather than leaving stale runtime mounted

The problem selector is the learner-facing lesson catalog for this routing model.
The command palette remains infrastructure for app actions, not lesson discovery.

### Code rendering and narration

- `Shiki` for syntax highlighting of learner-facing code templates
- syntax highlighting should be loaded through a fine-grained lazy bundle instead of the default all-language client bundle
- if a client language is not explicitly bundled for the current lesson set, code should fall back to readable plain text instead of bloating the runtime
- custom line metadata for active line, waiting line, and returned-line emphasis
- narration generated from frame-bound payloads, not ad hoc prose
- narration should render as a structured explanation block instead of a flat sentence
- the canonical explanation shape is `headline -> reason -> implication`, with optional evidence
- narration families such as `setup`, `advance`, `compare`, `prune`, `commit`, `return`, `reuse`, and `shift` should be reused across lessons instead of reinventing prose style each time

### Testing and QA

- `Vitest` for trace, projection, and verification tests
- `React Testing Library` for player and primitive integration tests
- `Playwright` for end-to-end playback, custom input, and author-mode flows
- structured JSON goldens for flagship lesson traces and frames
- optional screenshot diffs later for visual hardening, but not as the primary correctness layer

### Persistence and local-only features

- `localStorage` for recent inputs, selected approach, selected mode, and lightweight user preferences
- no backend in MVP

### Linting and formatting

- `ESLint`
- `Prettier`

## User Requirements

### Primary workflow

- open the app only when confused on a hard concept or problem
- jump directly to the visualization
- use step narration heavily
- sometimes load custom input from a failed whiteboard attempt
- often compare multiple approaches because interviews may ask for them

### What makes a visualization useful

- exact state is unambiguous
- hidden execution becomes visible
- waiting relationships are visible
- the step follows the One Visual Change rule
- narration explains why the change happened
- the right synchronized views are present for the problem
- the visualization has no visual lies, no missing state, and no ambiguous transitions
- the same important execution object is recognizable across views

### Confusion types the system must support

1. local-step confusion
2. execution-flow confusion
3. state-meaning confusion
4. whole-picture confusion
5. code-construction confusion

Matrix-based graph lessons should usually be authored through a dedicated
`grid-traversal` lesson family while still reusing the existing confusion types
such as `frontier-traversal` or `stack-execution`.

## Success Criteria

The product is succeeding when a flagship lesson can do all of the following:

- each learner-visible step maps to one semantic event and one real code line
- each learner-visible step performs exactly one visual change category
- the active state is obvious in under one second
- the learner can track what is waiting for what
- important state never disappears without an explicit visual representation of where it went
- custom input can be replayed without breaking the mental model
- the default desktop experience avoids unnecessary scrolling during normal playback
- author mode can explain why the visualization is both correct and pedagogically safe

## Scope And Non-Goals

### MVP scope

- visualization runtime
- primitive library
- lesson schema
- AI authoring workflow
- verification and author mode
- visualization-first shell
- 8 flagship lessons across the main confusion types

### Explicit non-goals for MVP

- long prose-heavy teaching pages
- account system
- collaboration
- SaaS billing
- generic CMS
- broad gamification
- compare mode in the first MVP cut

## System Overview

The app is built from 6 systems.

### 1. Lesson System

Owns typed lesson definitions.
A lesson declares:

- learning objective
- confusion type
- approaches
- input parser
- presets
- required synchronized views
- code template
- narration strategy
- verification expectations

### 2. Trace Engine

Owns semantic algorithm execution.
It converts parsed input and approach code into typed events.

Responsibilities:

- deterministic event generation
- event invariants
- variable snapshots
- scope and frame transitions
- mutation events
- return and result events

### 3. Projection Engine

Owns translation from semantic events to learner-visible frames.

Responsibilities:

- enforce One Visual Change
- bind frames to code lines
- produce primitive states
- produce narration payloads
- preserve state continuity between adjacent frames
- make hidden state transitions explicit instead of silently dropping them
- support mode-specific projections such as `focus`, `full`, and `code`

### 4. Visualization Runtime

Owns playback and synchronized rendering.

Responsibilities:

- play, pause, step, reset, scrub
- render all synchronized primitives from a frame
- preserve pointer continuity
- support custom input replay
- support approach switching
- keep transitions fast and deterministic

### 5. Primitive System

Owns the reusable data-structure and code views.
Primitives are stateless renderers with strict contracts.

Core primitives:

- `ArrayView`
- `SequenceView`
- `StackView`
- `QueueView`
- `HashMapView`
- `TreeView`
- `CallTreeView`
- `GraphView`
- `CodeTraceView`
- `StateView`
- `NarrationView`

Critical distinctions:

- `TreeView` is for structural trees
- `CallTreeView` is for recursive execution
- `GraphView` is for arbitrary graph and DAG relationships
- `shadcn/ui` components should wrap and compose these primitives, not replace them

### 6. AI Authoring And Verification System

This is a first-class product system, not a tooling afterthought.

Responsibilities:

- scaffold lessons from the lesson schema
- enforce required views for each confusion type
- generate trace and projection skeletons
- generate state-bound narration templates where possible
- run self-audits
- expose author mode
- block or warn on unverifiable lessons
- block lessons that are semantically correct but pedagogically unsafe

## Visualization Rendering Strategy

This is how the app should actually create animated algorithm visuals.

### Rendering model

- render data nodes, cells, panels, and frames as normal React components in the DOM
- render edges and connectors in an SVG layer positioned behind or above the node layer
- keep all positions in explicit coordinates owned by the layout engine or projector
- animate between frame states using `motion`, not imperative DOM mutation

### Why this model

- DOM components are better for text-heavy nodes, tables, stacks, badges, and accessible labels
- SVG is better for arrows, paths, graph edges, and highlighted connectors
- this split gives precise control without forcing the entire system into canvas or an off-the-shelf graph library

### Layout strategy by primitive family

- arrays, stacks, queues, and hash maps: manual deterministic layout using CSS grid or flex plus explicit measurement where needed
- structural trees: `d3-hierarchy` for deterministic hierarchical layout
- execution trees: custom layered layout tuned for focus-path teaching, not generic graph prettiness
- arbitrary graph lessons: custom positioned presets first; `dagre` or `elkjs` only if generic graph layout becomes necessary later

### Animation strategy

- each frame is declarative and complete
- `motion` animates node position, opacity, color, scale, and pointer movement between frames
- edges animate stroke color, opacity, and path changes between frames
- no hidden implicit transitions; every visible change must correspond to the frame diff and the declared visual change type

## End-To-End Flow

1. Define lesson and approach metadata.
2. Parse preset or custom input.
3. Generate typed semantic events in the trace engine.
4. Validate event invariants.
5. Project events into learner-visible frames.
6. Validate frame-to-code mapping, One Visual Change, and state continuity.
7. Generate structured narration from frame-bound state and event family.
8. Review the lesson in author mode.
9. Expose the verified lesson in learner mode.

## Canonical Contracts

These are the minimum contracts the implementation must honor.

```ts
interface LessonDefinition {
  id: string
  slug: string
  title: string
  confusionType: ConfusionType
  shortPatternNote: string
  approaches: ApproachDefinition[]
  defaultApproachId: string
  defaultMode: VisualizationMode
  viewportContract: ViewportContract
}

interface ApproachDefinition {
  id: string
  label: string
  codeTemplate: CodeTemplate
  parseInput: (raw: string) => ParsedInput
  presets: PresetDefinition[]
  requiredViews: RequiredView[]
  trace: (input: ParsedInput) => TraceEvent[]
  project: (events: TraceEvent[], mode: VisualizationMode) => Frame[]
  verify?: (events: TraceEvent[], frames: Frame[]) => VerificationReport
}

interface TraceEvent {
  id: string
  type: TraceEventType
  codeLine: string
  scopeId?: string
  payload: Record<string, unknown>
  snapshot: VariableSnapshot
}

interface Frame {
  id: string
  sourceEventId: string
  codeLine: string
  visualChangeType: VisualChangeType
  narration: NarrationPayload
  primitives: PrimitiveFrameState[]
  checks: FrameCheck[]
}

interface VerificationReport {
  isValid: boolean
  errors: VerificationIssue[]
  warnings: VerificationIssue[]
}
```

Key rules:

- pages do not own lesson logic
- pages compose a lesson player around lesson definitions
- trace is semantic
- projection is visual
- primitives render state only
- verification runs on semantic and projected outputs

## Primitive Contract Rules

Every primitive must support the subset of capabilities it actually needs, but the system-wide model is:

- stable ids
- pointers
- highlights
- annotations
- edge highlights where relevant
- compact and default variants where relevant
- empty state handling
- deterministic layout inputs

Global rules:

- a primitive must never infer semantic meaning from styling alone
- layout must be derived from actual rendered dimensions or declared dimensions, not hidden assumptions
- repeated states should support compact representation when full-size rendering harms comprehension
- pointer continuity beats ornamental animation

Execution-token identity is a separate layer from primitive-local tone.
That means:

- token identity answers which execution object the learner is tracking
- primitive-local highlight tone answers what local state that visual element is in
- multiple views should be able to project the same token identity without becoming visually identical widgets

## Application UI Rules

For app-level UI, follow `shadcn/ui` conventions:

- use `shadcn/ui` components before custom markup for controls and shell UI
- use semantic tokens and variants, not ad hoc color classes
- use composition, not one-off wrappers for standard controls
- keep forms, tabs, dialogs, drawers, alerts, empty states, and loading states inside the `shadcn/ui` system where possible

This rule applies to the shell and utility UI, not to the algorithm primitives themselves.

## Visualization Mode

The current product ships one projection mode only: `full`.

The runtime still projects semantic traces into learner-visible frames,
but mode switching is no longer part of the learner shell, command palette,
or persisted preferences.

## Required Synchronized Views By Lesson Type

### Pointer-state lessons

Must emphasize:

- exact pointer positions
- movement legality
- comparisons
- invariant text

### Stack-execution lessons

Must emphasize:

- current frame
- waiting frames
- current code line
- return flow

When the lesson is about recursive flow, aggregation, or return propagation, the execution tree should usually be the primary teaching surface.
The original structural tree may stay visible as supporting context, but it should not outrank the execution model unless the structure itself is the learner's main confusion.

### Memoization-reuse lessons

Must emphasize:

- execution tree or focused call tree
- recursion stack
- memo table
- code line
- current return value or candidate value

### Structural-mutation lessons

Must emphasize:

- before and after structure state
- mutation target
- affected links or edges
- result state

### Grid-traversal lessons

Must emphasize:

- the matrix as the primary world
- legal adjacency through the chosen grid neighborhood
- the current and next frontier cells
- visited or claimed region continuity
- queue or stack movement only when it explains traversal through the grid

Composition rules:

- `grid` is always stage-core and never auxiliary
- `queue` is co-primary for BFS matrix lessons
- explicit algorithm stacks are co-primary when the learner is following iterative DFS
- recursive call stacks stay auxiliary when recursion waiting relationships help
- state, narration, and code remain in support

## Content And Verification Decisions

These decisions are fixed for MVP so implementation does not drift.

- lessons are authored as TypeScript modules, not MDX
- short notes stay close to lesson files as data, not as long markdown pages
- golden verification uses structured JSON first
- screenshot-based visual regression is a hardening layer later, not the source of truth
- the MVP flagship set is fixed at 8 lessons before expansion
- verification must check pedagogical integrity, not only algorithmic output

## MVP Flagship Lessons

1. binary search
2. sliding window maximum
3. tree DFS traversal with call stack
4. subtree depth-style recursion problem
5. coin change memo DFS
6. house robber state transition
7. graph BFS frontier
8. heap-based top-k

## Visualization-Only Shell

The shell must be designed for high-intensity study, not editorial reading.

Default desktop composition:

- compact top utility bar
- dominant central visualization stage that holds all learner-facing algorithm structures
- a narrower right inspector for narration, code trace, compact code-state panels, and lightweight runtime status, plus a collapsible curriculum rail
- short narration near the active flow
- code trace docked beside, not inside, the main stage
- almost no decorative whitespace that pushes meaning off-screen

Shell rules:

- horizontal space is an asset and should be used aggressively
- vertical sprawl is a product bug
- the active state should stay near the visual center
- archived or low-importance states should be compacted
- arrays, queues, deques, heaps, graphs, trees, and output sequences belong inside the stage composition, not the support column
- compact code-state panels may stay beside narration and code when that keeps variable state tightly coupled to the active line
- auxiliary stage aids must be compacted before they can starve the narration or code/reference column
- the learner should rarely need to scroll during normal preset playback on desktop

## Stage Composition Roles

The old mental model of `primary`, `secondary`, and `tertiary` is too weak.
It classifies views by surface weight, but not by pedagogical job.

The stage should instead be designed around five roles:

- `support` - narration, code trace, compact code-state, lightweight runtime status
- `primary` - the main teaching surface for the current confusion
- `co-primary` - a second stage-core view without which the next step is not intelligible
- `secondary` - a true auxiliary execution aid, currently limited to recursive call stack and memo table
- `context` - a rare orientation view that may help, but should never duplicate or outrank the real teaching surface

This is the key rule:

- a view is `co-primary` if removing it makes the learner unable to answer "why did the next step happen?"

### Role rules

- `support` normally belongs in the inspector; the same scalar state may be placed under a standalone array to tighten the visual relationship, without changing its authored role
- `primary`, `co-primary`, and `context` belong in the stage composition
- `secondary` belongs in the auxiliary rail, not in the support column
- a lesson may have more than one `co-primary` when the algorithm truly has multiple synchronized mechanisms
- do not use `secondary` for arrays, queues, deques, heaps, graphs, trees, or output sequences
- `context` should be compact, docked, collapsible, or removable before it is allowed to compete with `primary` or `co-primary`

### Anti-rules

- do not demote the mechanism view to side-info if it explains the transition
- do not keep a duplicated structure as stage context when a richer execution view already subsumes it
- do not classify views only by primitive kind; classify them by learner question

### Current implementation note

Lesson composition should now be authored and reviewed in terms of:

- `support`
- `primary`
- `co-primary`
- `secondary`
- `context`

## Flagship Composition Audit

The flagship lessons should now be treated as follows.

### Binary Search

- `primary`: search interval array
- `support`: code-state for `lo`, `hi`, `mid`, narration, code trace
- no `co-primary` needed; the pointer-state lesson is already fully explained by one stage surface plus compact code-state

### House Robber

- `primary`: houses/state-transition row
- `support`: rolling DP scalar state, narration, code trace
- no extra stage context unless a future lesson variant introduces a second synchronized structure that truly explains the transition

### Maximum Depth Of Binary Tree

- `primary`: execution tree
- `secondary`: call stack
- `support`: narration, code trace

The structural tree should not be present by default here.
The execution tree already explains both recursion flow and return aggregation more directly.

### Graph BFS Frontier

- `primary`: graph frontier
- `co-primary`: frontier queue
- `support`: traversal state, narration, code trace

The queue explains why the next node is expanded.
It is not optional side info.

### Sliding Window Maximum

- `primary`: sliding window over the array
- `co-primary`: monotonic deque
- `support`: compact window/code-state, narration, code trace

The deque is part of the core mechanism.
Treating it as sidebar trivia weakens the lesson.

### Coin Change Memo DFS

- `primary`: execution tree / call tree
- `secondary`: memo table
- `secondary`: call stack
- `support`: narration, code trace

The learner needs both reuse and waiting-return flow, but memo and stack are
auxiliary aids rather than stage-core algorithm objects.

### Heap Top K

- `primary`: min heap
- `co-primary`: input scan
- `support`: compact threshold/top-k/code-state, narration, code trace

The heap and the current candidate must be seen together.
The scan is part of the main comparison story, not an afterthought.

### Tree DFS Traversal With Stack

- `primary`: structural tree
- `co-primary`: explicit stack
- `co-primary`: traversal output
- `support`: narration, code trace

The learner needs to see where traversal goes, what is waiting on the stack, and what has already been committed to output.

## Stage Composition Selection Rule

When choosing view weights for a lesson, ask these questions in order:

1. Which view best answers "what is happening right now?"
2. Which second view is required to answer "why is that the next step?"
3. Which remaining view is a true auxiliary execution aid such as a call stack or memo table?
4. Which remaining view only helps with orientation or reassurance?
5. Which views are merely code-state mirrors and therefore belong in support?

If a view only mirrors code values, keep its authored role as `support` even when the studio's standalone array layout places it beside the diagram.
If it explains the mechanism of the algorithm, it belongs in the stage.
If it is a recursive call stack or memo table, it may use `secondary`.

## Cross-View Execution Objects

The product should treat important execution objects as shared semantic tokens.

Examples:

- `lo`
- `hi`
- `mid`
- `i`
- `front`
- `curr`

These tokens are not owned by the stage.
They may appear in:

- pointer overlays in the stage
- state or code-status rows
- narration text
- later, code trace and audit tooling

The user should recognize them as the same object across these views.

## Narration As A Pedagogical Subsystem

Narration is not filler text beneath the state panel.
It is the explanation layer that turns code flow and visual change into learner understanding.

The canonical narration block should answer:

- what changed
- why it changed
- what that means now

So narration should be modeled as structured data, not only as a summary string.

Current structured shape:

- `headline` - the dominant learner-visible change
- `reason` - the rule, branch, or invariant behind that change
- `implication` - what survives, what is discarded, what is committed, or what should happen next
- `evidence` - compact supporting facts such as branch values or interval bounds

Hard rules:

- narration must describe the same learner-visible action as the frame's dominant event
- narration must reuse shared execution-token identity when it references tracked objects
- narration should prefer family-specific builders over freeform prose
- narration that talks about undeclared or unprojected execution objects should fail verification

Binary Search is the first live pilot of this stricter model.

This is the architectural reason pointer work should not remain a pointer-only refactor.

## Pointer Projection Architecture

Pointers are one spatial projection of shared execution tokens.

The chosen rendering direction is:

- execution token identity is shared across synchronized views
- pointers are overlay-rendered against primitive-owned anchors
- primitive renderers own geometry
- the pointer layer owns spatial pointer rendering and motion
- pointer overlays must not perturb layout

The first rollout should be compatibility-based:

- keep current `PointerSpec` authoring
- derive token identity from that contract internally
- migrate array and sequence views first
- use Binary Search as the first cross-view token pilot

This is intentionally more grounded than the older iterative app:

- no lesson-owned geometry hacks
- no pointer rows as the architectural model
- no view-local color meanings pretending to be shared semantics
- no undocumented coupling between pointer rendering and content layout

## Motion Contract

Motion is explanatory, not decorative.
It exists to make the adjacent-frame change legible when the learner is already confused.

Global motion rules:

- every animation must answer "what changed?"
- each frame gets one dominant motion event; supporting fades and color transitions may exist, but they must not compete with it
- motion is adjacent-frame only; the runtime does not invent catch-up movement across hidden state
- autoplay does not skip motion-important intermediate frames
- no ambient looping, bouncing, or theatrical spring motion on learner-facing primitives

Motion layers:

- shell motion: dialogs, drawers, tooltips, and command surfaces use short standard transitions
- stage motion: primitives explain movement, promotion, commitment, and return flow
- emphasis motion: a brief pulse, settle, or highlight shift may confirm a change, but should not become a second primary animation

Default timing scale:

- shell micro transitions: `120-200ms`
- highlight and color transitions: `160-220ms`
- pointer travel: `220-320ms`
- layout and node moves: `260-360ms`

Accessibility rule:

- `prefers-reduced-motion` disables travel-heavy motion and keeps only low-travel fades and color changes needed to preserve state continuity

Initial flagship interpretation:

- Binary Search should animate pointer travel, candidate-cell emphasis, code-line handoff, and code-state value commits
- recursion, memoization, and aggregation lessons should later animate stack push/pop, active call promotion, and return-value commitment using the same timing scale

### Viewport hint contract

Each primitive declares `PrimitiveViewportSpec` in its lesson `project.ts`:

- `role`: routes the primitive to a region — `"primary"`/`"co-primary"`/`"context"` → stage core, `"secondary"` → auxiliary rail, and `kind === "state"` or `"support"` → inspector or inline standalone-array state.
- `preferredWidth`: ideal width in px (900–980 stage-core, 280–420 auxiliary). Declared for every primitive in lesson data. Not yet consumed for dynamic column sizing but available for future use.
- `minHeight`: minimum height constraint.

The `splitPrimitives()` function in `lesson-player.tsx` reads `role` and `kind` to route primitives to regions. The Studio stage planner composes those primitives within one scene using a dominant world and compact mechanism-related side/before/after docks. Recursive execution aids keep their independent rail. Layout choices do not rewrite authored roles or data.

A verified run fixes its presentation capacity at one viewport. The
Studio stage reserves role-based companion docks and independent
scrollports; the frame cannot resize its surrounding shell. Spatial
renderers may consume a geometry-only run envelope built once from the
verified frames (native topology and contemporaneous label extent). This
is not another simulator: only the current frame contributes visible
nodes, edges, statuses, markers and values. The envelope never exposes
future algorithm evidence. Learner-chosen viewport, mode and input
changes may recompute capacity. Playback/autoplay/scrubbing may not.

Lesson authors should not hand-duplicate view roles across lesson metadata and projector code.
Each approach should define one shared view-spec list that contains:

- required-view metadata (`id`, `primitive`, `role`, `title`)
- viewport metadata (`preferredWidth`, `minHeight`, and runtime `role`)

The lesson definition derives `requiredViews` from that list, and the projector reads the same list when assigning primitive viewport roles.
This avoids drift where a lesson claims one primary teaching surface in metadata but renders another one as the primary stage surface at runtime.

### View rendering categories

Views fall into two categories that affect layout behavior:

**Spatial views** (tree, call-tree, graph, grid) — compute native pixel
geometry from their actual scene size; their local scrollports maintain
readable geometry for dense inputs. These are listed in
`SPATIAL_KINDS` in `studio-stage-model.ts`.

**Flow views** (array, sequence, stack, queue, hash-map, state) — use
container-responsive CSS flex/grid, large primary values and compact
telemetry/docks. Unfit linear inputs scroll inside the primitive.

The shell's responsive grid and stage model allocate room to the main
world, existing companion primitives and true secondary aids. Focus and
curriculum collapse change presentation only. Mobile tabs and scene
jumps preserve the one current frame.

### Extending the system

Adding a new primitive kind:

1. Define the view in `src/shared/visualization/views/` — own its cell sizing and internal overflow.
2. Register in `PrimitiveRenderer` — add a case to the switch.
3. Declare viewport hints in lesson `project.ts` — set `role`, `preferredWidth`, `minHeight`.
4. If the view is spatial (native calculated geometry) → register its kind in `SPATIAL_KINDS` in `studio-stage-model.ts` and verify local overflow.
5. No other layout changes needed. The stage composition adapts automatically.

## Workspace Structure

```txt
README.md
AGENTS.md
CODEX.md
PROJECT_CONTEXT.md
index.html
package.json
vite.config.ts
tsconfig.json
src/
  main.tsx
  app/
    providers/
    router/
    layouts/
  domains/
    lessons/
    tracing/
    projection/
    verification/
  entities/
    visualization/
    lesson/
  features/
    player/
    author-mode/
    custom-input/
    approach-switching/
  widgets/
    lesson-player/
    author-review/
  shared/
    ui/
    lib/
    config/
components.json
content/
  lessons/
    <slug>/
      lesson.ts
      presets.ts
      approaches/
        <approach>/
          code.ts
          trace.ts
          project.ts
          verify.ts
          notes.ts
      goldens/
        trace.json
        frames.json
docs/
  VISUALIZATION_FIRST_ARCHITECTURE.md
  VISUALIZATION_CREATION_PROTOCOL.md
plans/
  IMPLEMENTATION_PLAN.md
```

Notes:

- use Vite as the app runtime and bundler
- keep route wiring thin inside `src/app/router`
- `components.json` is part of the workspace contract because `shadcn/ui` is a chosen system dependency
- lesson definitions, tracing, projection, and verification live below `src/`
- goldens live with the lesson so authoring, verification, and maintenance stay local

## Non-Functional Requirements

### Correctness

- trace generation must be deterministic
- every frame must point back to a source event
- every learner-visible step must map to a code line
- verification failures must be visible in author mode

### Pedagogical integrity

- a frame may express only one visual change category at a time
- important state may not disappear without an explicit archived, completed, or transferred representation
- waiting, active, and returned state must remain visually legible across adjacent frames
- narration must describe the same change the frame is showing, not a larger combined operation
- projection must prefer extra small steps over compressed multi-change steps

### Performance

- step transitions must feel instant on normal flagship presets
- projection and verification should run fast enough for interactive custom input
- primitives should avoid layout jank between adjacent steps
- lesson playback should stay smooth on a common laptop without relying on canvas rendering
- code highlighting must stay off the initial hot path when possible; the visualization runtime should still render usable plain code before async highlighting resolves

### Viewport behavior

- flagship lessons must be optimized for desktop first
- normal presets should avoid scrolling on common desktop widths
- tall primary renderer canvases must fit within their primitive shells on flagship desktop presets, not only within the page viewport
- narrow screens may switch to simplified stacked layouts, but without losing step correctness

### Maintainability

- one canonical contract per subsystem
- no lesson-specific logic hidden inside primitives
- no page-specific layout hacks as the main rendering strategy
- shell-level UI should stay composable through `shadcn/ui` instead of custom one-off controls

## Author Mode And Quality Gates

Author mode, surfaced in the UI as lesson audit, exists because the learner often cannot tell whether the AI is wrong.

Author mode should show:

- source semantic event
- current code line
- full frame-backed event timeline
- previous frame to next frame diff
- invariant checks
- pointer continuity checks
- narration-bound values
- issue filtering across active and global runtime failures
- primitive focus controls that highlight the same live stage primitives the learner sees
- direct navigation back to referenced or adjacent frames and events on the same runtime state
- warning if more than one visual change occurred
- warning if a material state element disappeared without an explicit visual handoff
- warning if narration and visual change classify different learner-visible actions

The shell should not treat hotkeys as component-local callbacks.
Commands should be defined once, then exposed through:

- keyboard shortcuts
- the command palette
- the problem selector for lesson discovery
- visible footer or shell controls

A lesson is not ready until it passes:

- semantic trace verification
- frame verification
- code-line sync verification
- pedagogical integrity verification
- viewport sanity check
- custom input sanity check
- final-state verification
- golden JSON verification for flagship lessons

## Delivery Phases

### Phase 1: Foundation

- finalize schema and contracts
- scaffold the Vite React workspace
- bootstrap `shadcn/ui` in the workspace
- install the core stack libraries
- establish verification-first development rules

### Phase 2: Runtime Core

- build typed lesson loader
- build trace and projection core
- build playback engine
- build frame verification pipeline
- build pedagogical integrity verification into the same pipeline
- build code tokenization and line metadata pipeline

### Phase 3: Primitive Layer

- build core primitives
- build the SVG edge layer utilities
- build tree and call-tree layout engines
- build code trace and narration views
- build compact and focus-mode capabilities

### Phase 4: Learner Shell

- build the visualization-first desktop shell with `shadcn/ui`
- build input and preset workflow
- build approach and mode switching
- build local persistence for recent inputs and view preferences

### Phase 5: Author System

- build author mode
- build self-audit surfaces
- add golden-step verification for flagship lessons
- add pedagogical failure surfacing for skipped or overloaded steps
- build verification failure surfacing in the UI

### Phase 6: Flagship Lessons

- ship the 8 MVP lessons
- review and refine based on trust, pedagogical integrity, clarity, and speed of understanding

## Final Definition

The correct architecture for this product is:

- visualization-first
- confusion-first
- AI-authored but verification-gated
- pedagogically verified, not only algorithmically verified
- runtime-driven
- primitive-contract-driven
- code-synced
- narration-heavy
- prose-light
- desktop-study-optimized
- Vite React plus `shadcn/ui` for shell and controls
- DOM plus SVG plus Motion for the visualization layer

One-sentence definition:

**A verification-gated visualization system for when normal explanations fail.**

## Field guide: an execution companion
The lesson URL is a live figure, not another textbook. At the same verified
frame the learner can read the working instruction, see the mechanism change,
and compare the selected evidence with the prior frame. The compact notebook
keeps the active, highlighted source in view by default. Full source, state,
working memory and the syllabus can be opened without changing the trace.
The overview of a call tree uses only current calls, with locations reserved by
the existing verified-run topology; native-pixel Detailed calls remain available
for dense inputs. Both cameras respond to the scrollport, never the drawing.
No grade, causality or future value is inferred from visualization geometry.

### Field guide / execution notebook

The studio complements a textbook rather than replacing it. The default composition asks one question: what does this source instruction do to this pictured state? The main view binds its bottom line of executable TypeScript, mechanism, and marginal explanation to the **same verified frame**. On a phone the source instruction stays with the figure; the full listing remains one tab away. Paper, ink and a single teaching accent set the hierarchy without nested dashboard cards. The atlas and input library are supporting navigation, not a competing curriculum. Design reference: the public [Anthropic frontend-design](https://github.com/anthropics/skills/tree/main/skills/frontend-design) guidance on contextual typography, distinctive composition and restrained visual choices. No external skill executable was installed.

The step lens compares the current and preceding projected primitives only. It never simulates another solve, predicts a future call, or manufactures a change on a no-op. The first display affords the whole tree and a concrete compact memory readout; switch to Detailed calls to inspect full-size cards. Frames reserve positions against the run envelope, but hidden future nodes are never labeled or drawn. A geometry feedback regression with classic scrollbars must remain in the browser release suite.
