# Chat Export — `csarch2-machine5` (GRS Division)

- **Conversation ID:** `874ed545-a245-43f9-a487-c9379cf377aa`
- **Exported At:** 2026-11-30 01:04 (+08:00)
- **Workspace:** `/home/kerms/Documents/3rdyear/term7/CSARCH/csarch2-machine5`

---

## User
> tell me what this folder contains already

## Assistant
This folder (`/home/kerms/Documents/3rdyear/term7/CSARCH/csarch2-machine5`) is a newly scaffolded **Vite + React + TypeScript** project for **CSARCH2 Case Project #2: IEEE 754 Decimal64 Floating-Point Machine Simulator** (per `README.md`).

### Tech Stack & Tooling (`package.json`)
- **Runtime:** React 19 (`react`, `react-dom`)
- **Build & Dev:** Vite 7, TypeScript (~5.9.3), Tailwind CSS v4 (`tailwindcss`, `@tailwindcss/vite`)
- **Linting & Testing:** ESLint 9 (`eslint.config.js`), Vitest 4 (`vitest run --passWithNoTests`)
- **Note:** `node_modules/` is not currently installed in the root directory.

### Root Files
- `index.html`
- `vite.config.ts`
- `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`
- `eslint.config.js`
- `.nvmrc`, `.gitignore`, `LICENSE-VITE`

### Directories & Source Files
- `src/` — Default Vite/React starter files (`main.tsx`, `App.tsx`, `App.css`, `index.css`, `src/assets/react.svg`) plus empty placeholder folders (`.gitkeep` only):
  - `src/components/`
  - `src/features/decimal64/`
  - `src/features/division/`
  - `src/features/rounding/`
  - `src/features/subtraction/`
  - `src/shared/`
- `tests/` — Empty (`.gitkeep` only)
- `docs/screenshots/` — Empty (`.gitkeep` only)
- `public/` — Contains `vite.svg`

---

## User
> put these into context I will be working on the GRS Division

*(Attached 5 specification and planning images:)*
1. `uploaded_media_0_1795971545618.png` — General Directions & Required Outputs (Web GUI, GitHub repo, screenshots, 5–8 min YouTube walkthrough, well-commented source code, live deployment link, project demo)
2. `uploaded_media_1_1795971545618.png` — Machine 5: Decimal 64-bit Floating-Point Machine specification (Decimal64 conversion, 4 rounding methods, GRS subtraction & division with step-by-step output in Decimal, Binary with proper spacing, and Hexadecimal)
3. `uploaded_media_2_1795971545618.png` — Architecture overview diagram (User Input: Decimal / Binary / Hex -> Feature 1: Decimal64 Conversion, Feature 2: Rounding Methods, Feature 3: GRS Arithmetic -> Output: Results and internal representations)
4. `uploaded_media_3_1795971545618.png` — Git branching workflow (`main` -> `feature/decimal64`, `feature/rounding`, `feature/subtraction`, `feature/division` -> `feature/ui` -> Review -> Test -> Merge into `main`)
5. `uploaded_media_4_1795971545618.png` — Module breakdown (01 Decimal64 Representation, 02 Rounding, 03 GRS Subtraction, 04 GRS Division [NLec 14, 18], 05 Frontend, Integration & Release)

## Assistant
Got it—I have the full project context now.

Here is how your **GRS Division** work fits into **Machine 5 (IEEE 754 Decimal 64-bit Floating-Point Machine)**:

- **Target Branch & Directory:** `feature/division` → `src/features/division/`
- **Scope (Module 04 — NLec 14, 18):**
  - **Inputs:** Two operands in either **decimal** or **IEEE 754 Decimal64 hexadecimal** format.
  - **Core Logic:** Floating-point division using the **GRS (Guard, Round, Sticky)** method, including:
    - Unpacking / decoding operands (or interfacing with `decimal64` DPD encoding/decoding)
    - Sign determination, exponent subtraction (with bias handling), and significand division
    - Tracking **G, R, S** digits/bits and applying rounding (chopping, round-up, round-down, round-to-nearest ties-to-even—or coordinating with `rounding`)
    - Normalization and handling **special cases** (divide by zero, `0 / 0`, `±Infinity`, `NaN`, subnormals/underflow, overflow)
  - **Outputs:**
    - **Step-by-step intermediate solution** (showing internal representation and GRS computation steps)
    - **Final result** (including special cases) in:
      1. Decimal
      2. Binary (with proper spacing)
      3. Hexadecimal
  - **Deliverables to keep in mind:** Well-commented source code and unit tests in `tests/` covering normal, special, and edge cases.

How would you like to start? For example, we can:
1. Check `git status` / branches and set up `feature/division`,
2. Design the TypeScript types/interfaces for `division` (and how it connects to `decimal64`, `rounding`, and `shared`), or
3. Jump straight into implementing the GRS division engine and tests.
