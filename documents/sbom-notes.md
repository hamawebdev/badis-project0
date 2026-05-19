# Guardian AI — SBOM Notes & Dependency Policy Register

**Purpose:** the controlled register of every third-party dependency Guardian AI ships with, with the reasoning that justified its admission. Required by `engineering-rules.md` §5.

The actual machine-readable Software Bill of Materials (`sbom-js.json`, `sbom-native.json`) is produced per release; this document is the *human-reviewable rationale* alongside it.

**Owner:** Project lead (admission), Safety + Regulatory workstreams (admission of dependencies on the safety path).

**Status:** v0 — the lists below seed the register from the dependencies already present in this repo (the Obytes starter). Dependencies the production rebuild will not need are flagged for removal under ticket E1.2 (`engineering-rules.md` §1.3).

---

## 1. Admission policy summary

A dependency may be added only if it satisfies every condition in `engineering-rules.md` §5.2:

- Maintained upstream, on a supported version.
- Licence compatible with the product's licensing posture (see §4 below).
- Does not open a network socket on the safety path (`risk-register.md#haz-data-002`).
- Does not transitively pull in a dependency that violates the above.

Approval levels:

- **L1 — Project lead** for non-safety-path JavaScript dependencies.
- **L2 — Project lead + Safety workstream** for any dependency on a safety-critical workspace (see `engineering-rules.md` §3.1).
- **L3 — Project lead + Safety + Regulatory** for any new native dependency (Gradle, Pod, or system library) regardless of workspace.

---

## 2. Categories used in this register

| Category | Meaning |
|----------|---------|
| `runtime-app` | Ships in the production app to end users. |
| `runtime-safety` | Ships in the production app *and* is on the safety path. Strictest admission rules. |
| `build-only` | Used at build/compile time only; not shipped to users. |
| `test-only` | Used in tests; not shipped. |
| `tooling` | CLIs, linters, formatters; not shipped. |
| `pending-removal` | Currently in `package.json` from the Obytes starter; scheduled for deletion in ticket E1.2. |

---

## 3. Register — current dependencies

The lists below capture the dependencies currently in `package.json`. Each entry records the admission decision; entries marked `pending-removal` are not approved for the regulated build.

> When the monorepo restructure (ticket E1.1) lands, this section is regenerated per workspace. Until then it lists the single-app repo.

### 3.1 Approved — `runtime-app`

- `expo`, `expo-router`, `expo-constants`, `expo-crypto`, `expo-dev-client`, `expo-font`, `expo-image`, `expo-linking`, `expo-localization`, `expo-splash-screen`, `expo-status-bar`, `expo-system-ui`, `expo-updates` — Expo SDK 54 stack. Approved as the application framework per TD-001. License: MIT.
- `react`, `react-dom`, `react-native`, `react-native-web`, `@expo/metro-runtime` — runtime framework. License: MIT.
- `react-native-edge-to-edge`, `react-native-gesture-handler`, `react-native-keyboard-controller`, `react-native-reanimated`, `react-native-safe-area-context`, `react-native-screens`, `react-native-svg`, `react-native-worklets`, `react-native-nitro-modules`, `react-native-url-polyfill`, `@expo/html-elements` — RN core extensions. Approved.
- `@gluestack-ui/core`, `@gluestack-ui/nativewind-utils`, `@gluestack-ui/utils`, `nativewind`, `tailwindcss`, `tailwind-merge`, `tailwind-variants`, `uniwind`, `@tailwindcss/cli` — UI primitives and styling. Approved.
- `@gorhom/bottom-sheet`, `@shopify/flash-list`, `@legendapp/motion`, `moti`, `react-native-flash-message`, `lucide-react-native` — UI building blocks. Approved.
- `@tanstack/react-query`, `@tanstack/react-form`, `@tanstack/zod-form-adapter`, `react-query-kit`, `zod` — data and validation. Approved. Zod is also approved on the safety path (it is pure and offline).
- `zustand` — state management. Approved.
- `i18next`, `react-i18next` — localization. Approved.
- `react-native-mmkv` — local key-value storage for app preferences (TD-005 scope only). Approved.
- `react-native-restart` — for explicit app restart on irrecoverable errors. Approved.
- `react-aria`, `react-stately`, `react-error-boundary` — accessibility primitives and error containment. Approved.
- `lodash.memoize` — pure utility. Approved.

### 3.2 Approved — `build-only` / `tooling`

- `babel-preset-expo`, `@babel/core`, `babel-plugin-module-resolver` — build.
- `typescript`, `eslint` (+ flat-config plugins), `prettier-plugin-tailwindcss` — tooling.
- `jest`, `jest-expo`, `jest-junit`, `@testing-library/react-native` — test infrastructure.
- `husky`, `lint-staged`, `commitlint`, `@commitlint/config-conventional` — git hooks and conventions.
- `cross-env`, `dotenv`, `tsx`, `np` — task runners.
- `expo-doctor`, `@expo/config` — Expo tooling.

### 3.3 Pending removal — `pending-removal`

Items present from the Obytes starter that the regulated rebuild does not require. These are removed during ticket E1.2.

- `axios` — was used by the starter's HTTP layer; the on-device-only posture removes the need for an HTTP client in `runtime-app` scope. May return if Phase 5 introduces a controlled update channel that needs HTTP, at which point a new admission decision is made.
- `app-icon-badge` — starter dev convenience; not needed.
- `expo-router` example screens under `auth`, `feed`, `style-demo` — code, not dependencies, but enumerated here for cross-reference (TD-008).

### 3.4 Approved but **not yet present** — future safety-critical native modules

These will be added during Phase 1 / Phase 2. Each will go through L3 approval at the moment it lands.

- The LiteRT runtime native artifact for `modules/inference-runtime` (TD-004).
- The native append-only event-log implementation for `modules/event-log` (TD-005).
- The custom foreground-service implementation for `modules/foreground-service` (TD-006).
- The custom telephony module for `modules/emergency-dialler` (TD-007).

### 3.5 MVP-grade native dependencies (admitted under a relaxed posture)

These third-party native libraries are admitted **for the MVP build only**. They short-cut
the in-house native modules in §3.4. Each is scheduled to be **replaced** by the
corresponding regulated-grade in-house module before the SaMD submission.

| Dependency | Replaces (eventually) | Rationale |
|------------|------------------------|-----------|
| `react-native-ble-plx` | in-house `modules/ble-link` (Nitro) | Battle-tested community BLE library; needed end-to-end before the regulated module can be designed. |
| `react-native-immediate-phone-call` | in-house `modules/emergency-dialler` (TD-007) | Tiny native intent wrapper; MVP path. Native dialler with cancel-window state machine remains the regulated v1 target. |
| `expo-keep-awake` | part of `modules/foreground-service` (TD-006) | Foreground wake-lock for MVP foreground-only monitoring. |
| `expo-haptics` | (kept) | Cancel-window haptic feedback. |
| `expo-av` | (kept) | Cancel-window alert sound. |

MVP-grade dependencies do **not** clear the safety-path admission rules in §1 above; they
are explicitly admitted as a short-cut for the MVP demo. PRs that promote MVP code to the
regulated channel must replace them with the in-house equivalents.

---

## 4. Licensing posture

Guardian AI is a proprietary product. The licensing posture is:

- Permissive licences (MIT, Apache 2.0, BSD 2- / 3-clause, ISC) are acceptable.
- Weak copyleft (LGPL) is acceptable for libraries dynamically linked at the standard boundary, provided the engineering team has documented the satisfaction of the copyleft requirements (offer of source, attribution).
- Strong copyleft (GPL, AGPL) is **not** acceptable for any code that ships in the app.
- Source-available non-OSS licences (e.g. SSPL, Elastic) are **not** acceptable for any code that ships in the app.
- Public-domain / CC0 is acceptable.

A dependency's licence is recorded in this register at admission and re-validated on every version bump.

---

## 5. Supply-chain hygiene

- **Lockfile.** `pnpm-lock.yaml` is the source of truth for JavaScript dependency versions and is committed. No floating ranges are accepted in `dependencies`.
- **No live registries on the safety path.** A safety-path module must not pull dependencies from a registry at runtime.
- **No git-URL deps.** A dependency that points at a git URL (rather than the npm registry) is not admitted.
- **No private-fork deps without disclosure.** Forks are allowed but must be disclosed in §3 with the rationale and the upstream we are following.
- **Vulnerability scanning.** CI runs an advisory check on every PR. A newly-discovered advisory on a safety-path dependency blocks the next release until reviewed.
- **Audit log.** Admissions, version bumps, removals, and rationales are recorded in this document and surface in each release-evidence bundle's `dependency-decisions.md`.

---

## 6. Update / removal procedure

### 6.1 Adding a dependency
1. Open a PR that adds the dependency to `package.json` (or the relevant workspace manifest), updates the lockfile, and appends an entry to §3 of this document.
2. The PR description names the approval level (L1 / L2 / L3) and the approvers.
3. CI's dependency-check job verifies the approval against the touched workspace's category in `engineering-rules.md` §3.1.

### 6.2 Bumping a dependency
1. Open a PR with the version bump and any required code adjustments.
2. The corresponding §3 entry is updated with the new version.
3. If the bump crosses a major version on a safety-path dependency, L2 approval is required even though the dependency itself was previously approved.

### 6.3 Removing a dependency
1. Open a PR that removes the dependency and any code that consumed it.
2. The §3 entry is moved to a "removed in vMAJOR.MINOR.PATCH" subsection at the bottom of the document with the removal rationale.
3. The release-evidence bundle's `dependency-decisions.md` for the next tag records the removal.

---

## 7. Open items

- Choose the BLE library or commit to a fully in-house bridge for `modules/ble-link`.
- Validate the LiteRT distribution channel (vendored binary vs. Maven artifact) and its licence terms.
- Decide whether to keep `app-icon-badge` in `build-only` rather than removing it.
- Re-evaluate the inclusion of every Obytes starter dependency once the production rebuild is feature-mapped (some currently-approved items may turn out unused and move to "removed").
