# Guardian AI — CODEOWNERS Template

**Purpose:** the source-of-record for *who reviews what* in Guardian AI. Translated to a `.github/CODEOWNERS` file once the monorepo restructure (ticket E1.1) lands; until then the rules are enforced by named-reviewer assignment on PRs.

**Authority:** required by `engineering-rules.md` §6.4. Aligned to the workstreams named in the strategy plan §5.

---

## 1. Workstream owners (placeholders)

These are the roles, not the people. Real names are filled in as the team grows; until then the project lead carries every role.

| Role / handle | Workstream | Phase introduced |
|---------------|------------|------------------|
| `@project-lead` | All workstreams (placeholder) | Phase 0 |
| `@safety-owner` | Safety & emergency response | Phase 0 (currently `@project-lead`) |
| `@regulatory-owner` | Quality, Regulatory & Clinical Affairs | Phase 0 (currently fractional consultant) |
| `@firmware-owner` | Firmware | Phase 1 |
| `@connectivity-owner` | Connectivity & link reliability | Phase 1 |
| `@algo-owner` | Intelligence & clinical algorithms | Phase 1 |
| `@app-owner` | App experience | Phase 1 |
| `@hw-owner` | Hardware (production track) | Phase 1 |
| `@security-owner` | Cybersecurity & privacy | Phase 2 (fractional until Phase 3) |
| `@vv-owner` | Verification, Validation & Testing | Phase 2 |
| `@ops-owner` | Manufacturing & operations | Phase 5 |
| `@gtm-owner` | Business & GTM | Phase 5 |

Every workstream has exactly one named owner at any time. The owner can delegate review for a specific PR but cannot delegate accountability.

---

## 2. Ownership map (post-monorepo-restructure)

Each row is one path glob and the reviewers required for any PR touching it. Where two reviewers are listed, both must approve.

### Safety-critical workspaces (two reviewers, one must be `@safety-owner`)

| Path | Reviewers |
|------|-----------|
| `packages/safety/**` | `@safety-owner` + `@algo-owner` |
| `modules/emergency-dialler/**` | `@safety-owner` + `@app-owner` |
| `modules/foreground-service/**` | `@safety-owner` + `@connectivity-owner` |
| `modules/ble-link/**` | `@safety-owner` + `@connectivity-owner` |
| `modules/event-log/**` | `@safety-owner` + `@regulatory-owner` |
| `modules/inference-runtime/**` | `@safety-owner` + `@algo-owner` |
| `packages/telemetry/**` | `@safety-owner` + `@connectivity-owner` |
| `packages/baseline/**` | `@safety-owner` + `@algo-owner` |
| `packages/arrhythmia/**` | `@safety-owner` + `@algo-owner` |
| `packages/inference/**` | `@safety-owner` + `@algo-owner` |
| `apps/mobile/src/features/critical-event/**` | `@safety-owner` + `@app-owner` |
| `apps/mobile/src/features/onboarding/**` *(contact/consent/locale flows only)* | `@safety-owner` + `@app-owner` |

### Domain / app surfaces (one reviewer)

| Path | Reviewers |
|------|-----------|
| `packages/domain/**` | `@algo-owner` |
| `apps/mobile/src/features/live/**` | `@app-owner` |
| `apps/mobile/src/features/history/**` | `@app-owner` |
| `apps/mobile/src/features/settings/**` *(non-safety-critical settings only)* | `@app-owner` |
| `apps/mobile/src/features/device/**` | `@app-owner` + `@connectivity-owner` |

### Tools and harnesses

| Path | Reviewers |
|------|-----------|
| `tools/signal-bench/**` | `@vv-owner` + `@algo-owner` |
| `tools/validation-harness/**` | `@vv-owner` + `@algo-owner` + `@regulatory-owner` |
| `tools/traceability/**` | `@vv-owner` |

### Firmware

| Path | Reviewers |
|------|-----------|
| `firmware/esp32-research/**` | `@firmware-owner` |
| `firmware/production-hw/**` | `@firmware-owner` + `@hw-owner` |

### Controlled documents

| Path | Reviewers |
|------|-----------|
| `documents/technical-decisions.md` | `@project-lead` + (depending on which TD changes) the affected workstream owner |
| `documents/risk-register.md` | `@safety-owner` + `@regulatory-owner` |
| `documents/data-dictionary.md` | `@algo-owner` + `@firmware-owner` |
| `documents/glossary.md` | `@project-lead` (any owner may propose changes) |
| `documents/engineering-rules.md` | `@project-lead` + `@safety-owner` |
| `documents/intended-use.md` | `@regulatory-owner` + `@safety-owner` |
| `documents/release-evidence-bundle.md` | `@vv-owner` + `@regulatory-owner` |
| `documents/sbom-notes.md` | `@project-lead`; L2/L3 changes additionally require `@safety-owner` and/or `@regulatory-owner` |
| `documents/CODEOWNERS-template.md` (this file) | `@project-lead` |
| `documents/ifu/**` | `@regulatory-owner` + `@app-owner` |
| Other `documents/**` | `@project-lead` |

### Repository plumbing

| Path | Reviewers |
|------|-----------|
| `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` | `@project-lead` (L1 deps); `@safety-owner` if touching a safety-path workspace's manifest; `@regulatory-owner` if touching native dependencies |
| `eslint.config.mjs`, `tsconfig.json`, `jest.config.js`, `babel.config.js`, `commitlint.config.js`, `lint-staged.config.js` | `@project-lead` |
| `eas.json`, `app.config.ts` | `@app-owner` + `@security-owner` (Phase 2+ for security-relevant changes) |
| `.husky/**`, `.github/**` | `@project-lead` + `@vv-owner` (Phase 2+ for CI changes) |

---

## 3. Cross-cutting rules

- **Two-reviewer rule on safety-critical paths.** Per `engineering-rules.md` §3.2 — never reduced.
- **`@safety-owner` veto.** Holds explicit veto power on PRs touching safety-critical workspaces; veto must be in writing on the PR with the reason.
- **`@regulatory-owner` veto on labelling and IFU.** Holds explicit veto power on `documents/intended-use.md`, `documents/ifu/**`, in-app help that mirrors the IFU, and any release-channel promotion of a regulated build.
- **Self-review is forbidden.** A PR author cannot be one of their own required reviewers, even if they hold both relevant roles.
- **Drive-by reviews are not accepted on safety-critical paths.** Per `engineering-rules.md` §6.4.

---

## 4. Conversion to a real `.github/CODEOWNERS`

Once the monorepo restructure lands and GitHub usernames are wired up, this document is translated into a `.github/CODEOWNERS` file. The translation:

- Uses `*` as the catch-all to `@project-lead` so no path is unowned.
- Lists more specific path rules afterward; the last matching rule wins, which is the desired semantic.
- Encodes "two reviewers, one must be X" by listing the team alias for the safety-critical owners group plus the relevant workstream owner.

The translated `.github/CODEOWNERS` is generated by a small script in `tools/` so this document remains the source of truth; PRs that hand-edit the generated file are rejected.

---

## 5. Updates

- Adding a new workspace, native module, or controlled document requires adding it here in the same PR.
- Adding or changing an owner requires a PR signed by the project lead.
- Removing a path from a safety-critical row (loosening review) requires the same dual-review rule as touching the safety-critical code itself.

---

## 6. Open items

- Replace placeholder handles with GitHub usernames once the team is in place.
- Decide team-alias names (`@guardian-ai/safety`, `@guardian-ai/regulatory`, etc.) for the generated file.
- Add a row for the post-market support team once Phase 5 introduces it.
