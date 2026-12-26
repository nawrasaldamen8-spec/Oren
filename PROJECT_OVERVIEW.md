# Oren — Project Overview & Scope

## 1. Project Summary & Goal

**Oren** is a browser-based educational **Pseudocode IDE**, **Step-by-Step Algorithm Visualizer**, and **Empirical Big-O Performance Analyzer** built for a university Algorithms course.

Its goal is to let students write academic pseudocode directly in the browser, watch how the algorithm operates on data step by step, measure its runtime behavior across growing input sizes, and compare the measured growth against standard Big-O complexity classes.

> **Related documents:**
> - Language specification: [PSEUDOCODE_RULES.md](./PSEUDOCODE_RULES.md)
> - Visual design system: [OREN-DESIGN.md](./OREN-DESIGN.md) (`VS Code Dark Web` tokens)
> - Brand logo & favicon: [OREN.svg](./OREN.svg)

---

## 2. Core Functional Modules (5 Pillars)

### 2.1 Pseudocode Editor & Workspace Files
- **Virtual File System (Left Sidebar Explorer + Editor Tabs):** Each algorithm or script lives as a file (`*.oren`) persisted automatically in `localStorage`. Supports creating new files (`+`), opening files in editor tabs, closing tabs (`×`), renaming, duplicating, and deleting, plus a dedicated **Presets** section for the 7 built-in course algorithms.
- **Quick Search / Command Bar (Top Bar):** Fast lookup across workspace files and built-in presets.
- Powered by **CodeMirror 6** with line numbers and a custom language definition for `Oren Pseudocode v1`.
- Custom syntax highlighting (`StreamLanguage.define`, `HighlightStyle.define`, `syntaxHighlighting`) tailored to the language rules.
- Active execution line highlighting (`Decoration.line`) synchronized with the Visualizer playback position.
- Dedicated **Run (`▷`)** button on the right side of the editor tab bar.
- Syntax and runtime error reporting with exact line and column numbers (surfaced in the bottom `Output` tab and highlighted in the editor).
- Built-in **Syntax Guide** modal summarizing `Oren Pseudocode v1` rules for quick student reference.

### 2.2 Execution Engine (Interpreter + Web Worker)
- Pure TypeScript pipeline: **Lexer** → **Recursive-Descent Parser** → **AST** → **Dual-Mode Interpreter**.
- Executes off the main UI thread inside a Vite module **Web Worker**:
  ```ts
  new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' })
  ```
- Supports immediate **cancel / terminate-and-respawn** so infinite loops or long analyses never freeze the browser.
- Runs in two distinct modes:
  - **Trace Mode (for Visualizer):** Records semantic steps (`line`, `compare`, `swap`, `write`, `read`, `var-change`, `call`, `return`, `print`, `done`). Each step captures the state snapshot of `A`, local and global variables, call stack depth, and a human-readable narration string (e.g., `Compare A[2] (14) > A[3] (9)`).
  - **Benchmark Mode (for Analyzer):** Executes the AST rapidly without allocating trace snapshots, counting elementary operations (`totalOps` plus breakdown of `comparisons`, `swaps`, `arrayWrites`, and `arrayReads`) and elapsed wall-clock time (`ms`).
- Enforces safety limits defined in [PSEUDOCODE_RULES.md](./PSEUDOCODE_RULES.md) (trace step cap, benchmark operation cap, recursion depth cap, strict 1-based bounds checks, and division-by-zero checks).

### 2.3 Visualizer
- Lives in the dedicated **`Visualizer`** tab of the Right Sidebar so it can expand horizontally for wide array displays.
- Reads the ordered trace steps produced by the Interpreter.
- Two interchangeable visual representations:
  - **Bars View** (proportional vertical bars representing array values).
  - **Boxes View** (indexed cells displaying explicit `1..n` indices and variable pointer badges such as `i`, `j`, `mid`, `low`, `high`, `minIdx`, and `pivot`).
- Full playback controls: **Play**, **Pause**, **Step Forward**, **Step Backward**, **Reset**, **Jump to End**, **Timeline Scrubber**, and **Speed Control**.
- Step filter toggle: **All Steps** (semantic line-by-line steps) vs. **Array Events Only** (skipping scalar variable updates to focus on comparisons, swaps, and writes).
- Human-readable step narration string synchronized with the current step.
- Keeps the Visualizer tab clean and focused exclusively on the array animation and controls; live local/global variables and Call Stack depth are displayed in the dedicated **`Variables`** tab of the Bottom Panel.
- Console output (`print(...)` logs, final `return` value, and errors) is displayed in the dedicated **`Output`** tab of the Bottom Panel.

### 2.4 Performance & Big-O Analyzer
- Automatically runs the compiled AST inside the Web Worker across **7 progressive input sizes** tailored to the active algorithm mode, with selectable depth presets:
  - **Fast / Standard / Deep** profiles (e.g., Sorting up to `n = 500`–`1000`, Searching up to `n = 2000`–`5000`).
  - Automatic per-run operation cap cutoff (`2,000,000` elementary operations) to prevent slow quadratic/cubic runs from stalling analysis.
- Generates deterministic test distributions based on algorithm mode:
  - **Sorting:** Sorted, Random (averaged across 5 deterministic seeds), and Reversed arrays.
  - **Searching:** Best-case target position, Random present targets (averaged), and Absent target.
- Dynamically classifies **Best Case**, **Average Case**, and **Worst Case** using actual measured operation counts (so algorithms like Lomuto Quick Sort correctly identify sorted/reversed input as Worst Case and random input as Average/Best Case). Displays which input distribution produced each case.
- Fits the closest asymptotic complexity class over `totalOps` from:
  - `O(1)`, `O(log n)`, `O(n)`, `O(n log n)`, `O(n^2)`, `O(n^3)`
  - Uses Ordinary Least Squares (`R^2`) combined with ratio-stability coefficient of variation (`CV` of `y / f(n)`) to reliably separate close classes such as `O(n)` vs. `O(n log n)`.
- Outputs summary metrics and a tabular breakdown (`n`, `Best`, `Average`, `Worst`, `Comparisons`, `Swaps/Writes`, `Total Ops`, `Time (ms)`).

### 2.5 Charts
Built with **Recharts** (`LineChart`, `ResponsiveContainer`, `Line`, `XAxis`, `YAxis`, `CartesianGrid`, `Tooltip`, `Legend`):
1. **Performance Growth Curve:** Plots measured `Best`, `Average`, and `Worst` curves against input size `n`, with a toggle between **Operations** (`totalOps`) and **Time (`ms`)**.
2. **Big-O Comparison Curve:** Overlays the selected measured curve against toggleable anchored reference curves (`O(1)`, `O(log n)`, `O(n)`, `O(n log n)`, `O(n^2)`) scaled to the measured data, with a **Linear / Log** Y-axis toggle so slower-growing curves remain visually distinguishable.

---

## 3. MVP Algorithm Scope (7 Presets — All 1-Based)

All built-in presets follow `Oren Pseudocode v1` and strict `1-based` indexing (`A[1..n]`):

| Algorithm | Default Mode | Expected Best | Expected Average | Expected Worst |
| --- | --- | --- | --- | --- |
| **Bubble Sort** (early-exit `swapped` + `break`) | Sort | `O(n)` | `O(n^2)` | `O(n^2)` |
| **Insertion Sort** | Sort | `O(n)` | `O(n^2)` | `O(n^2)` |
| **Selection Sort** | Sort | `O(n^2)` | `O(n^2)` | `O(n^2)` |
| **Merge Sort** (uses `array(size)`) | Sort | `O(n log n)` | `O(n log n)` | `O(n log n)` |
| **Quick Sort** (Lomuto, pivot = `A[high]`) | Sort | `O(n log n)` | `O(n log n)` | `O(n^2)` |
| **Linear Search** | Search (Unsorted) | `O(1)` | `O(n)` | `O(n)` |
| **Binary Search** | Search (Sorted) | `O(1)` | `O(log n)` | `O(log n)` |

### Algorithm Mode Detection
- **Smart Auto-Detect:** Uses preset metadata when a built-in algorithm is loaded, or checks whether custom code references the `target` identifier.
- **Manual Override:** Allows switching at any time between `Sort`, `Search (Unsorted)`, and `Search (Sorted)`.

---

## 4. IDE Layout, Resizable Bounds & Design System

### 4.1 VS Code-Style Shell Regions
The application uses a fixed full-viewport IDE shell with collapsible, resizable panes that enforce strict maximum bounds (preserving a usable minimum width and height for the central code editor):

- **Top Bar:**
  - *Left:* [OREN.svg](./OREN.svg) brand logo.
  - *Center:* Quick Search / Command bar (search workspace files and built-in presets).
  - *Right:* Panel visibility toggles (**Left Sidebar**, **Bottom Panel**, **Right Sidebar**) plus the **Syntax Guide (`?`)** trigger.
- **Left Sidebar (File Explorer):**
  - Collapsible; resizable rightward via `↔` handle up to **~25% of viewport width (`~300px` cap)**.
  - Header with **New File (`+`)** action.
  - Lists user workspace files (`*.oren`) with rename, duplicate, and delete actions, plus a collapsible **Presets** section containing the 7 built-in algorithms.
- **Center Column:**
  - *Top — Multi-File Editor:* Tab bar showing open files (`×` close, `+` new file, and **`▷` Run** button anchored on the far right) above the CodeMirror 6 editor.
  - *Bottom — 4-Tab Panel:* Rounded card (`8px` radius), collapsible and resizable upward via `↕` handle up to **~55% of center height**, containing **4 tabs**:
    1. **`Input`** — manual array `A`, `target`, and algorithm mode selector (`Auto / Sort / Search (Unsorted) / Search (Sorted)`).
    2. **`Output`** — `print(...)` logs, final `return` value, and syntax/runtime errors with line numbers.
    3. **`Random`** — quick array generator (size, min/max range, one-click `Random`, `Sorted`, `Reversed`, and `Nearly Sorted`).
    4. **`Variables`** — live local/global variables and Call Stack depth synchronized with the active Visualizer step.
- **Right Sidebar (3-Tab Tool Panel):**
  - Collapsible; resizable leftward via `↔` handle up to **~50%–55% of viewport width** (giving generous horizontal room for visualizations and charts).
  - Contains **3 tabs** (one per tool; extensible for future tools):
    1. **`Visualizer`** — Bars & Boxes views, playback controls, step filter toggle, and step narration.
    2. **`Analyzer`** — `Analyze Big-O` trigger, `Fast / Standard / Deep` depth selector, Best/Average/Worst summary cards, Big-O badges, and results table.
    3. **`Charts`** — Performance Growth Curve (`Ops` / `Time ms`) and Big-O Comparison Curve (anchored reference curves + `Linear / Log` Y-axis toggle).

### 4.2 Design System (`OREN-DESIGN.md` — "VS Code Dark Web") & Branding
- **Dark-Only Theme:** Adheres strictly to the `VS Code Dark Web` tokens in [OREN-DESIGN.md](./OREN-DESIGN.md) (no Light Mode toggle):
  - Backgrounds & surfaces: `#1f1f1f` (neutral canvas), `#252526` (surface), `#2d2d2d` (surface-2), `#3c3c3c` (secondary).
  - Primary copper-amber accents: `#d97757` (primary), `#b55d42` (`primary-60`), `#e2886b` (`primary-70`), `#f0a890` (`primary-80`), `#f3c6b6` (tertiary).
  - Text & borders: `#cccccc` (`on-surface`), `#e8ebed` (`on-surface-strong`), `#374151` (`1px` border), `#d16969` (error), `#ffffff` (inverse).
- **Flat Utility Chrome:** Hierarchy via tonal contrast and `1px` borders — no heavy shadows, gloss, or gradients. Modest corner radii (`4px` controls/inputs/buttons, `8px` cards and bottom panel card, `0px` sidebars) and compact `26px` buttons.
- **Typography:** `system-ui` across all UI chrome per [OREN-DESIGN.md](./OREN-DESIGN.md); `monospace` (`Cascadia Code`, `Consolas`, `monospace`) strictly inside the CodeMirror code editor and line numbers.
- **Branding:** [OREN.svg](./OREN.svg) used for both the top-left header logo and the browser favicon.

---

## 5. Technical Stack & Target Architecture

### Technology Stack
| Concern | Choice |
| --- | --- |
| UI Framework | React + TypeScript |
| Build Tool & Dev Server | Vite |
| Background Execution | Module Web Workers (Vite native worker bundling) |
| Code Editor | CodeMirror 6 |
| Data Visualization / Charts | Recharts |
| Unit Testing | Vitest |
| Language / UI Locale | English |
| Theme / Styling | Dark-only, strict [OREN-DESIGN.md](./OREN-DESIGN.md) tokens |

### Planned Directory Structure (`src/`)
```text
public/
└── OREN.svg                   # Favicon & static logo asset
src/
├── core/                      # Pure TypeScript (zero React dependencies)
│   ├── language/              # tokens.ts, lexer.ts, ast.ts, parser.ts
│   ├── interpreter/           # types.ts, interpreter.ts (Trace + Benchmark modes)
│   ├── analyzer/              # datasets.ts, bigO.ts, analyzer.ts
│   ├── presets/               # presets.ts (7 canonical 1-based algorithms)
│   └── workspace/             # workspace.ts (virtual file system & persistence helpers)
├── worker/
│   ├── protocol.ts            # Typed message contracts (runTrace, runBenchmark, cancel)
│   ├── engine.worker.ts       # Off-main-thread parser, interpreter, and analyzer
│   └── workerClient.ts        # Promise wrapper + terminate/respawn cancellation
├── components/
│   ├── Layout/                # TopBar, ResizablePane, SyntaxGuideModal
│   ├── Sidebar/               # FileExplorer (workspace files + presets)
│   ├── Editor/                # EditorTabs, CodeMirrorEditor, pseudocodeLanguage.ts
│   ├── BottomPanel/           # InputTab, OutputTab, RandomTab, VariablesTab
│   ├── Visualizer/            # BarsView, BoxesView (1..n + pointer badges), Controls
│   ├── Analyzer/              # AnalyzerToolbar (depth & run), SummaryCards, ResultsTable
│   └── Charts/                # GrowthChart (Ops/ms), BigOComparisonChart (Anchored + Linear/Log)
├── hooks/                     # useEngineWorker, usePlayback, usePersistedState
├── styles/                    # tokens.css (OREN-DESIGN.md variables) & global layout styles
└── App.tsx
```

---

## 6. Planned Implementation Phases

1. **Phase 1 — Project Scaffold & Language Core:** Initialize Vite + React + TypeScript + Vitest; copy `OREN.svg` to `public/`; implement `tokens.ts`, `lexer.ts`, `ast.ts`, and `parser.ts` with unit tests covering valid grammar and syntax errors.
2. **Phase 2 — Dual-Mode Interpreter, Presets & Web Worker:** Implement Trace and Benchmark execution modes, add all 7 canonical 1-based presets, enforce runtime safety limits, verify correctness via unit tests, and wrap execution in the Web Worker client.
3. **Phase 3 — Performance & Big-O Analyzer Core:** Implement deterministic dataset generators, 7-size runner (`Fast` / `Standard` / `Deep`), dynamic Best/Average/Worst classification, and OLS `R^2` + ratio-stability `CV` Big-O fitting; verify all 7 presets classify to their expected complexity classes.
4. **Phase 4 — IDE Shell, Virtual File System, Editor & Bottom Panel:** Implement the `OREN-DESIGN.md` dark-only tokens and VS Code-style shell (`TopBar` with logo, quick search, panel toggles, and Syntax Guide; resizable `FileExplorer` up to ~25% / ~300px; multi-tab CodeMirror 6 editor with `▷` Run button; resizable 4-tab `BottomPanel` up to ~55% height: `Input`, `Output`, `Random`, `Variables`) with `localStorage` auto-save.
5. **Phase 5 — Right Sidebar `Visualizer` Tab:** Implement the resizable Right Sidebar (up to ~50%–55% viewport width) and the `Visualizer` tab with Bars and Boxes views (`1..n` indices and variable pointers), playback controls, `All Steps` / `Array Events Only` toggle, and step narration synchronized with the bottom `Variables` tab and active editor line.
6. **Phase 6 — Right Sidebar `Analyzer` & `Charts` Tabs + Verification:** Build the `Analyzer` tab (`Analyze Big-O` trigger, depth selector, summary cards, results table) and `Charts` tab (Performance Growth Curve & Big-O Comparison Curve with `Linear` / `Log` toggle); run full verification (`npm test`, `npx tsc --noEmit`, `npm run build`, and end-to-end browser checks).

---

## 7. Verification Criteria
- All unit tests pass in **Vitest** (lexer, parser, error reporting, interpreter trace/benchmark modes, all 7 presets producing exact sorted arrays / search indices, safety limit enforcement, and Big-O classifier accuracy).
- Zero TypeScript errors (`npx tsc --noEmit`).
- Clean production build (`npm run build`).
- Interactive browser check confirms virtual file management (create, open in tab, rename, delete, close), quick search, panel resizing limits and toggles, step playback (forward/backward/scrub/filter) synced with the `Variables` tab, Big-O analysis, worker cancellation, chart rendering, and faithful adherence to [OREN-DESIGN.md](./OREN-DESIGN.md) and [OREN.svg](./OREN.svg).
