# Primitive Visual Specification

## Purpose

This document defines how primitives should look.

The primitive system is not complete with data contracts alone.
A fresh implementation chat also needs the visual grammar:

- orientation
- sizing
- spacing
- node anatomy
- pointer rendering
- panel shell
- typography
- semantic color usage

Without this, two correct implementations can still look incompatible and reduce learning quality.

This spec also defines how state remains visually continuous across steps so a learner does not lose track of what just happened.

## Global Visual Direction

The product should look like a dense, deliberate study instrument.
Not like a dashboard kit and not like a playful toy.

Visual character:

- dark base
- strong semantic contrast
- low decoration
- mono-friendly information density
- clear primary vs secondary hierarchy
- compact but not cramped

## Panel Shell

Every primitive sits inside a panel shell unless it is the single full-canvas surface.

### Panel anatomy

- 1 panel title row
- optional short subtitle row
- content region
- optional micro legend or annotation strip

### Panel style

- dark neutral background
- thin low-contrast border
- slightly rounded corners
- subtle inner spacing
- no heavy shadows
- no glassmorphism

### Panel spacing

- title to content: tight
- primitive-to-primitive gap: medium
- primary canvas gets more breathing room than secondary panels

## Typography

### Fonts

- shell UI: sans
- visualization labels, state, code, and node internals: mono

### Text hierarchy

- panel titles: medium emphasis
- node primary values: strong emphasis
- node subtitles / annotations: muted but readable
- tertiary labels: dim but still legible

### Rules

- never let typography look editorial
- numbers and algorithm state should feel precise
- avoid oversized headings inside primitives

## Sizing Scale

Use a consistent size scale across primitives.

### Cell and node sizes

- `xs`: tiny support markers only
- `sm`: compact repeated states
- `md`: default cell or node size
- `lg`: primary active node size when lesson requires emphasis

### Recommended defaults

- array cell: `48 x 48`
- compact array cell: `36 x 36`
- tree node default: `48 x 48`
- call-tree node default: `128 x auto`
- compact call-tree node: `96 x auto`
- hash-map row height: `44`
- tree level spacing: `88`
- tree sibling spacing: `96`
- call-tree level spacing: `116`
- call-tree sibling spacing: `152`
- code line height: stable mono line height, not browser default drift

These are starting contracts, not random values.
If changed globally, update this spec.

## Grid Visual Grammar

Matrix-based graph problems should render through `GridView`.
The learner should read it as a dense spatial board, not a spreadsheet.

Rules:

- cells are compact squares on a stable board
- row and column coordinates are optional and subdued
- semantic cell states drive appearance, not raw ad hoc colors
- the board stays visually stable while traversal moves through it
- queue or stack views may accompany the board, but the board remains the main world

Recommended defaults:

- grid cell: `48 x 48`
- grid cell gap: `6`
- coordinate gutter: compact mono labels only when the lesson benefits from coordinates
- in-cell annotation: tiny mono text, one short word when possible

Preferred semantic states:

- `blocked`
- `open`
- `visited`
- `frontier`
- `source`
- `target`
- `path`
- `region`
- `done`
- `dim`

Problem-specific labels such as `land`, `water`, `fresh`, or `rotten` should map
onto these stable visual states instead of inventing one-off color systems.

### Grid overlays

Use overlays only for transient teaching hints:

- neighbor arrows
- frontier rings
- path traces
- region outlines
- focus boxes

Overlay rules:

- overlays must not perturb board layout
- overlays should be sparse and adjacent-frame scoped
- overlays should clarify legal movement or frontier spread, not replace the board

## Execution Token Visual Grammar

Execution tokens are the learner-recognition layer shared across views.

They are not a pointer-only styling trick.
They are how the learner should recognize that the same execution object appears in:

- the stage
- the state panel
- step narration
- later, code trace and author tooling

### Token style slots

Use shared style slots rather than raw colors:

- `accent-1`
- `accent-2`
- `accent-3`
- `accent-4`
- `success`
- `warning`
- `error`
- `muted`

These styles are shared across views.
The exact shape differs by view, but the identity should remain recognizable.

### Same token, different projection

The same execution token may render as:

- an arrow pointer in the stage
- an accented state row
- an inline narration token chip
- a code-trace variable emphasis

This is intentional.
The system should feel like technical drawings of the same object from different angles.

## Pointer Projection Grammar

Pointers are one visual projection of execution tokens onto spatial targets.
They must be visually consistent across all primitives.

### Pointer anatomy

- compact arrow glyph with chevron tip, stem, and small anchor dot
- short mono label attached to the arrow, not a bordered pill
- thin connector or anchor relationship to target when needed
- token-derived style
- stable placement around the target

### Pointer placement rules

- arrays and sequences: above or below cells, not floating randomly
- stacks and queues: beside the relevant edge (`top`, `front`, `back`)
- trees and call trees: near node perimeter, biased upward or sideways to avoid covering node value
- code trace: left gutter marker or inline line chip, never both unless in author mode

### Pointer style

- compact mono label
- high-contrast stroke and text color with no bordered chip chrome
- the arrow itself is the pointer; do not wrap it in a badge or pill
- no cartoon arrows
- if a line is needed, keep it thin and precise
- pointer rendering is overlay-rendered and may not change layout

### Pointer stacking

When multiple pointers target the same element:

- stack them deterministically
- preserve a stable order by priority then id
- do not let them overlap unreadably
- do not widen or heighten the primitive because they appeared

## Narration Token Grammar

Narration should be able to render inline execution-token chips.

Example:

- `mid` appears as a compact inline token
- the same token identity is used by the stage pointer and the state row

Rules:

- narration token chips should stay compact and mono-friendly
- they should not become large decorative badges
- they should preserve the same token identity as the synchronized visual state
- narration may mention a token without showing every local semantic tone that other views carry

## State And Code Token Grammar

State and code views should eventually support token-aware rendering.

### StateView

- state rows representing a shared execution token should use the same token identity as the stage projection
- this does not mean state rows should look like pointers
- it does mean the learner should recognize `mid` in state as the same `mid` seen in the stage and narration

### CodeTraceView

- code trace should support token-aware variable emphasis when the same execution object already exists in the synchronized frame context
- code should remain readable first; token rendering is supportive, not noisy
- token identity should be reused when it improves learner recognition, not sprayed onto every variable indiscriminately

## Token Vs Highlight

Do not collapse token identity and highlight tone into one visual system.

- token identity is cross-view and answers: which execution object is this?
- highlight tone is local to the primitive and answers: what state is this element in right now?

Example:

- `mid` can keep one token identity across views
- the array cell it targets can still be in `compare`
- the narration token chip can stay visually stable even while local cell semantics change

## State Continuity Rules

Visual correctness is not enough.
State must also remain trackable across adjacent frames.

Global rules:

- a materially important state object may not vanish without an explicit done, archived, transferred, or returned representation
- if a frame exits a scope, the learner must still be able to see what completed and where control returned
- compacting archived state is allowed, but silent disappearance is not
- the active object, waiting object, and result object must not visually swap roles without a clear handoff
- tracked explanatory signals such as pointers, active markers, and current-frame tokens should move or hand off instead of blinking out and reappearing

## Motion Rules

Motion is part of visual continuity.
It should explain the next change, not add mood.

Global rules:

- animate only adjacent-frame change
- keep one dominant motion event per frame
- prefer movement for movement semantics, and fades or color shifts for commitment semantics
- never use bounce or elastic springs on learner-facing primitives
- reduced-motion mode keeps state continuity through color and opacity changes, not travel-heavy motion

Default timing:

- color and highlight transitions: `160-220ms`
- pointer travel: `220-320ms`
- layout motion: `260-360ms`

First-pass primitive guidance:

- `ArrayView`: token-projected pointers should travel between cells; strongly emphasized cells may scale slightly on compare/found/commit
- `StateView`: changing values should commit with a short vertical handoff rather than hard-swap instantly
- `CodeTraceView`: the active line should hand off through a sliding highlight instead of blinking between rows

Pointer movement should be read as token travel or token handoff, not as a local arrow gimmick.

## Semantic Color Usage

Color is semantic, not decorative.

### Required semantic meanings

- `active`: current focus of execution
- `compare`: currently being checked against something
- `candidate`: possible next choice or best-so-far contender
- `done`: completed and no longer active
- `found`: successful result or confirmed answer
- `error`: invalid, dead, overshoot, or impossible state
- `memo`: cached / reused state
- `base`: base-case or terminal valid state
- `dim`: inactive background state

### Color rules

- text remains readable in every state
- borders and fills should work together, not fight each other
- active states get the strongest contrast, not the brightest arbitrary color
- dim states must still be readable enough to preserve context

## ArrayView / SequenceView Visual Rules

### Orientation

- horizontal by default
- wrap only if the lesson explicitly requires multi-row layout

### Cell anatomy

- primary value centered
- optional index row below
- optional small annotation slot

### Visual behavior

- indices are muted, never stronger than the values
- range highlights should feel continuous when possible
- compared cells should be visually distinct from active pointer placement

### Sequence boundary-track variant

- For prefix-state problems, show numbered boundaries alternating with
  symbols, with a state marker below each boundary. Never center a symbol on
  a boundary index: that would conflate the input with its prefix state.
- Make reachability readable without color: use true, false and ? labels
  with the corresponding found, error and dim tones, plus a small legend.
  Show a preceding parent as a compact index rather than an unexplained arrow.
- Keep candidate and final-witness brackets aligned to their actual boundary
  anchors. Apply the semantic tone consistently to the bracket and its symbols.
  The final segmentation uses adjacent intervals for each word.
- Keep dictionary/context chips and the candidate's actual decision evidence
  in the same stage-core composition. The board remains the primary surface;
  explanatory prose and code do not replace it.
- Expand across the available stage width on desktop. Retain the same spatial
  order and legible minimum columns on a phone. A longer input may scroll
  horizontally inside its own ruler, but must not cause horizontal page
  scroll. Context and evidence stay within the board width. The default
  short example fits without ruler scrolling.
- Reuse shared pointer anchors and transition semantics; a stationary pointer
  stays attached to its boundary during a panel reflow.

## StackView Visual Rules

### Orientation

- vertical by default
- newest / top item at the top unless the lesson explicitly declares otherwise

### Anatomy

- one card or row per frame/item
- optional frame details inside the row
- clear `top` marker near the active edge

### Visual behavior

- active frame is strongly emphasized
- waiting frames are visible but secondary
- completed frames may shift to a done tone instead of disappearing instantly
- popping a frame must leave a visible handoff to the returned caller when that relationship matters
- if a stack frame projects a shared execution token, the frame label should carry that token identity while frame detail carries the call-specific payload

## QueueView Visual Rules

### Orientation

- horizontal by default for small queues
- vertical allowed when item details are large

### Anatomy

- clear `front` and `back` markers
- items aligned in strict order

### Visual behavior

- dequeue target must be obvious
- enqueue insertion side must be obvious

## HashMapView Visual Rules

### Orientation

- table/list form by default

### Anatomy

- key column
- relationship marker or separator
- value column
- optional status annotation per row

### Visual behavior

- memo/read/write states should be visible without turning the table into a rainbow
- unknown values use a distinct but subdued placeholder state

## TreeView Visual Rules

### Orientation

- root at top
- children below
- vertical hierarchical flow by default

### Node anatomy

- default structural node: compact square or rounded square
- primary label centered
- optional sublabel or metadata chip only when the lesson requires it

### Edges

- thin SVG connectors
- neutral by default
- highlighted path edges use semantic edge tones

### Layout behavior

- sibling spacing must be even and deterministic
- trees should not feel stretched just because space exists
- subtree focus should use highlight and edge emphasis, not random scaling

## CallTreeView Visual Rules

### Orientation

- root at top
- execution expands downward
- current path remains visually central when possible

### Node anatomy

Call-tree nodes are richer than structural tree nodes.
They should have:

- function label or state label at top
- large primary state value
- optional badge such as `CURR`, `MEMO`, `BASE`, `DEAD`
- optional footer for return value or candidate summary

### Visual behavior

- current node is strongest state
- active path is clearly emphasized
- solved or archived branches are compacted
- repeated dead or overshoot states should prefer compact nodes
- branch completion and return flow must remain visually legible when a node leaves the active path
- focus mode is the default visual mode
- when call-tree nodes project a shared execution token, the function label should carry that token identity while the node state value stays lesson-specific

## GraphView Visual Rules

### Orientation

- depends on lesson, but layout must be deterministic
- do not rely on force-directed random motion for teaching views

### Node anatomy

- compact circle or rounded square depending on lesson type
- short centered label

### Visual behavior

- frontier, visited, current, and target states must be distinct
- edges should stay secondary unless they are the active traversal path

## CodeTraceView Visual Rules

### Layout

- fixed-width code block
- stable line numbers
- one active line highlight at a time in learner mode
- optional waiting/return markers in secondary tones

### Visual behavior

- active line must be immediately visible
- syntax highlighting must not compete with semantic line highlighting
- token-aware variable emphasis should stay inline with code text, not turn code into a badge wall
- the first pilot should decorate only the active line or otherwise strongly relevant spans, not every repeated variable mention in the file

## StateView Visual Rules

### Layout

- compact key/value list or small grid
- real variable names only

### Visual behavior

- changed values may show previous -> current when helpful
- invariants should appear as a separate line, not mixed into variable rows

## NarrationView Visual Rules

### Layout

- one compact explanation panel
- one-step explanation only
- close to the main visualization, not far below the fold
- clear internal hierarchy:
  - explanation label
  - main headline
  - optional `Because`
  - optional `So now`
  - optional evidence chip row

### Visual behavior

- semantic colored segments match the on-screen state
- when narration names a shared execution token, it should render that token with the same token identity used in synchronized views
- narration must describe only the one learner-visible change in the current frame
- narration should keep `headline`, `reason`, and `implication` visually distinct instead of blending them into one paragraph where possible
- evidence should stay compact and chip-like, not turn into a second state table
- avoid large paragraphs
- keep line length compact for fast scanning

## Composition With Main Lesson Surface

### Visual restraint and stable frame geometry

Use typography, spacing and subtle surface differences to establish the
workspace hierarchy. Borders and colored outlines belong to actual
algorithm objects, focus states and necessary structural separation, not
nested HUD panels, every label, or decorative badges. Normal-size
sentence-case headings and restrained semantic color are preferable to
uppercase micro-labels. Long values, state rows and worklist evidence
remain locally scrollable with an accessible focus/overflow affordance.

Allocate responsive before/after/side slots using their presentation role,
not the latest member count or annotation. Keep a fixed camera and
primary shell at a fixed viewport. Legend, queue endpoints, pointer and
annotation lanes, current-step content, code pane, and phone narration
reserve space even when a particular frame contains no value. Meaningful
changes still appear immediately inside those slots, including verified
pointer travel, queue membership and edge highlights. A dense-world pan
reveals the current node without resizing the rest of the interface.

### Studio stage structure

The desktop workspace is a flat instrument with three columns: compact
learning navigation, a dominant mechanism scene, and an execution
inspector with the current step, invariant, active source and supporting
state. Top case controls and bottom transport are separate from primitive
geometry. Focus collapses both flanking rails, preserving the trace.

Stage planning reuses the actual authored primitive roles:

- **Array / rolling DP:** a large adaptive horizontal row; standalone
  arrays place the scalar state and actual previous-to-current deltas
  directly below. Sliding window keeps its deque in a compact dock
  and scalar state near code.
- **Explicit stack DFS:** the tree is the dominant world; the real stack
  docks beside it and the ordered result below it. A projected annotation
  such as `next` distinguishes a pending focus from the currently active
  visited node without changing either's underlying status.
- **Graph / grid BFS:** the network or board is dominant, queue docked
  below it with front and back grounded in the actual order.
- **Heap:** input scan in the upper dock and the heap tree below.
- **Recursion / memoization:** a dominant call tree with compact adjacent
  call stack and memo table. Large trees retain readable labels and pan
  internally; show the authored active call when focus changes.
- **Prefix DP:** the boundary ruler and candidate evidence own the scene;
  avoid duplicating its state bench inside the same visual.

Spatial geometry is computed in native CSS pixels from the actual
scrollport, not by scaling a tiny picture or stretching text. Preserve
authored node order and stable edge relationships; grow gaps and node
size for wider scenes, then keep a readable minimum and local scroll
when the scene is dense. An edge highlight can resolve the structural
edge by its exact id or explicitly matching endpoints (reverse only
for undirected edges). Text labels and semantic cues must not collide.
Flow cells size from their own available container; compact docks avoid
reserving space for absent arrows/annotations. Queue animation must not
leave a removed cell looking like a live item.

### Primary and secondary weights

Use the full scene area for the mechanism, and keep companions compact
without illegibly shrinking their values. Do not box all views as equal
floating cards. Prefer flat surfaces, deliberate borders and high-contrast
semantic labels. At wide desktop widths scale actual typography and
node/cell size, not app zoom. The source inspector highlights the exact
projected code line and scrolls it into view; wrap long code lines by
default with an explicit unwrapped mode for experienced readers.

Narrow screens preserve the same frame and mechanisms using trace,
source and optional context tabs. Give spatial scenes a definite phone
camera height independent of their previous desktop drawing; resize the
native geometry and reveal the same authored focus on a breakpoint
change. Small default trees and graphs must fit inside the actually
visible stage, not only their scroll container. Put the primary world
first and dock even an input scan below it on a phone. Stage-local
scroll/jump controls make related views accessible without horizontal
page scroll or implicit playback changes.

### Anti-rules

- do not give every panel the same weight
- do not leave large unused void areas that break the eye path
- do not place narration so far away that it feels disconnected from the active step
- do not couple scroll regions — primary and secondary scroll independently

## Visual Done Criteria

A primitive is not visually done until:

- orientation is defined
- default size is defined
- compact size is defined if needed
- pointer placement is defined
- annotation positions are defined
- semantic states are visually distinguishable
- important state continuity is preserved across adjacent frames
- composition role is defined
- it still reads clearly in the main lesson shell

In the lesson reader a call tree has two scales. Whole tree uses compact
argument/result marks. Detailed calls uses larger native DOM faces that can
scroll rather than shrink below legibility. The current frame, call identity,
manual camera choice and step index remain independent. Working memory
summaries display only actual stack frames and non-null memo entries.
