# Guardian AI — Risk Register (Seed)

**Purpose:** the controlled, living inventory of hazards associated with Guardian AI. The register is the source of truth that PRs touching safety-critical code must reference. Each hazard carries an ID (`HAZ-AAA-NNN`) that is tagged in source and tests.

**Status:** v0 seed — written from the prototype's behaviour and the architecture in the technical implementation plan. Will grow during Phase 0 hazard-analysis workshops with the clinical advisory board, and during every subsequent phase exit review.

**Methodology, in brief:** for each hazard we record what can go wrong, how it could happen, who/what is affected, how serious it is, how likely it is, the mitigation, the residual risk after mitigation, and how the mitigation is verified. Severity and likelihood use coarse bands (`negligible`/`minor`/`serious`/`critical` and `rare`/`occasional`/`frequent`) for this seed; the formal scoring scheme is set in Phase 0.

**Linked documents:**
- `technical-decisions.md` — many mitigations are direct consequences of TD-001..TD-008.
- `data-dictionary.md` — field-level plausibility ranges underpin several mitigations.
- `Guardian_AI_Technical_Implementation_Plan.md` — module/feature names referenced below.

---

## Hazard categories

| Prefix | Area |
|--------|------|
| `HAZ-DIAL` | Emergency-dialler path |
| `HAZ-DET` | Detection / inference correctness |
| `HAZ-BASE` | Personal-baseline correctness |
| `HAZ-LINK` | BLE link, reconnection, packet integrity |
| `HAZ-BG` | Background-execution / OS lifecycle |
| `HAZ-DATA` | Persistence, integrity, privacy |
| `HAZ-UX` | User-facing interactions on safety-critical paths |
| `HAZ-SEC` | Cybersecurity surface |
| `HAZ-OPS` | Operational / post-market |

---

## Hazards

### HAZ-DIAL-001 — Unintended emergency call
- **What goes wrong:** the dialler places a real call (to a personal contact or the public-emergency number) when no critical event occurred.
- **Causes considered:** false-positive detection; UI cancel never reached the user; cancel window too short; OS killed the app between decision and the user's cancel; race between detection and an in-progress dialling sequence.
- **Affected:** the user (panic, social cost), the recipient, the public-emergency service (false-alarm load), the company (regulatory and legal exposure).
- **Severity:** critical (for calls to public emergency) / serious (for calls to a personal contact).
- **Likelihood (pre-mitigation):** occasional.
- **Mitigations:**
  - Tiered state machine with a mandatory cancel window before any dial (TD-007).
  - Cancel UI is unmissable: full-screen, default-focused cancel button, haptic + audio + visual, no other dismiss path until the window elapses.
  - Dialler refuses to dial unless an `eventId` is already written to the safety log (TD-005).
  - Locale-resolution fail-closed for the last tier (TD-007).
  - User can opt out of automated calling entirely; opt-out is a single toggle in `features/settings`.
  - Daily simulated dry-run in CI exercises the cancel path with timing variance.
  - False-positive rate is a pre-registered metric for the pivotal evaluation.
- **Residual risk:** acceptable subject to clinical evaluation hitting the pre-registered false-alarm ceiling.
- **Verification:** unit tests of `packages/safety`, differential tests vs. `modules/emergency-dialler`, Maestro e2e covering cancel + proceed-to-dial-then-cancel + locale-unknown-refusal, field-test report in Phase 3.
- **Traced from:** strategic Risk #1 (top of Risks & Mitigations).

### HAZ-DIAL-002 — Failed emergency call when a real event is in progress
- **What goes wrong:** the user actually needs help and the call never reaches anyone.
- **Causes considered:** no SIM / no service / airplane mode; permission revoked; foreground service killed; contact list empty; locale unknown so the last tier refuses to dial; all personal contacts unanswered and locale is unknown.
- **Affected:** the user (potential serious harm).
- **Severity:** critical.
- **Likelihood (pre-mitigation):** occasional.
- **Mitigations:**
  - Pre-condition checks at onboarding and on every app foreground: telephony permission held, at least one contact configured, locale resolved, foreground service alive.
  - Persistent banner if any precondition fails.
  - The wearable continues to log the event locally so post-event review is possible.
  - SMS fallback path is **out of scope for v1** (per strategy plan); documented as a deferred mitigation to consider in v1.1.
- **Residual risk:** non-zero. The product cannot substitute for an emergency service it cannot reach; the IFU must say so explicitly.
- **Verification:** onboarding e2e covers each missing-precondition case; Maestro suite covers airplane-mode and permission-revocation scenarios.

### HAZ-DIAL-003 — Wrong-number dial (calling someone other than the configured contact)
- **What goes wrong:** the dial reaches a number that was not selected by the user.
- **Causes considered:** contact reassignment in the system address book between configuration and event; copy-paste or normalisation bug in the dialler; tier index off-by-one.
- **Severity:** serious.
- **Likelihood (pre-mitigation):** rare.
- **Mitigations:**
  - The dialler stores the resolved phone number (not the contact ID) at the moment of configuration, with an explicit user-visible review screen.
  - A periodic background check warns the user if a configured contact's underlying number changed in the system address book; the configured number remains the source of truth until the user confirms the update.
  - Differential test covers tier-index boundary cases.
- **Residual risk:** rare and mitigated.

### HAZ-DET-001 — Missed critical arrhythmia
- **What goes wrong:** a true arrhythmia event occurs and is not flagged, so no call is placed.
- **Causes considered:** electrode contact loss; high motion artefact; baseline corruption (HAZ-BASE-001); model drift; out-of-distribution morphology; HR is missing for a window.
- **Severity:** critical.
- **Likelihood (pre-mitigation):** occasional.
- **Mitigations:**
  - Sensitivity ≥ 95 % is a pre-registered acceptance criterion.
  - Motion-gating is a *suppress-detection* mechanism only during weak signals, never a *suppress-event* mechanism for strong signals; the rule is encoded in `packages/arrhythmia`.
  - Link-quality and electrode integrity surface a user-visible warning *and* a flagged window in the history view, so the user knows their device was not effectively monitoring.
  - Refusal to operate in a "monitoring" state if quality is below a threshold for too long; UI surfaces "Monitoring paused — check fit".
- **Residual risk:** intrinsic to the indication and bounded by the pre-registered sensitivity floor.
- **Verification:** validation harness regression gate; pilot data adjudication.

### HAZ-DET-002 — False-positive critical arrhythmia
- **What goes wrong:** the model flags an arrhythmia where none is present, triggering the cancel-window UX.
- **Severity:** minor → serious (depending on user state).
- **Likelihood:** occasional.
- **Mitigations:**
  - Specificity ≥ 95 % is a pre-registered acceptance criterion.
  - Hysteresis and refractory periods in `packages/arrhythmia`.
  - Cancel window with an unmissable UI gives the user a clean correction path.
  - Frequency of cancels is monitored as a post-market metric.
- **Residual risk:** bounded by the specificity floor and the cancel UX.

### HAZ-DET-003 — Model file replaced or corrupted
- **What goes wrong:** the LiteRT model loaded at runtime is not the one V&V was performed against.
- **Causes considered:** tampering, partial download, hash mismatch, version-skew between app build and model bundle.
- **Severity:** serious.
- **Likelihood:** rare.
- **Mitigations:**
  - Content-addressed model file; `modules/inference-runtime` refuses to load any file whose hash does not match the pinned hash (TD-004).
  - The pinned hash is part of the release-evidence bundle.
  - Model file is shipped inside the signed app bundle, not downloaded at runtime in v1.
- **Residual risk:** very low.

### HAZ-BASE-001 — Personal baseline corrupted by an unrepresentative learning window
- **What goes wrong:** the user calibrated while ill, under stress, on a new medication, or during exertion; the baseline encodes that state as "normal" and subsequent decisions drift.
- **Severity:** serious (drives both HAZ-DET-001 and HAZ-DET-002).
- **Likelihood:** occasional.
- **Mitigations:**
  - The calibration window is bounded, gated by low-motion epochs, and asks the user for explicit confirmation at the end.
  - Documented recalibration triggers: long absence of wear, large persistent baseline-delta, user-initiated recalibration in `features/settings`.
  - The baseline carries a `confidence` field and a `samplesUsed` field that the UI surfaces.
  - The IFU instructs the user not to calibrate during illness, after exertion, or after a medication change.
- **Residual risk:** acceptable with user-facing transparency.

### HAZ-LINK-001 — Silent link loss not detected
- **What goes wrong:** the OS reports the BLE connection as open while no frames are arriving.
- **Cause considered:** observed in the prototype (`ble_service.dart`), motivating the dual-layer watchdog.
- **Severity:** serious.
- **Likelihood:** frequent on some Android OEMs.
- **Mitigations:**
  - Active heartbeat watchdog in `modules/ble-link` (forced reset if no frame in N seconds even when the OS reports connected).
  - Liveness telemetry counted and surfaced as link quality.
  - Foreground-service notification reflects link state.
- **Residual risk:** low after watchdog mitigation.
- **Verification:** loopback BLE simulator test (`tools/signal-bench` BLE mode) exercises the silent-loss case.

### HAZ-LINK-002 — Frame corruption parsed as valid data
- **What goes wrong:** a corrupted frame is decoded into plausible-looking but wrong values.
- **Severity:** serious (could affect detection).
- **Likelihood:** occasional on a noisy radio.
- **Mitigations:**
  - CRC32 trailer per frame in the production format (TD-003).
  - Hard-reject ranges in the data dictionary catch most decoder failures.
  - Sequence-number gaps are observable; large gaps invalidate ongoing detections within a window.
- **Residual risk:** very low after CRC + range checks.

### HAZ-BG-001 — OS kills the foreground service mid-monitoring
- **What goes wrong:** continuous monitoring stops without the user knowing.
- **Causes considered:** OEM battery optimisation; Doze; app swipe-from-recents.
- **Severity:** serious.
- **Likelihood:** frequent on un-handled OEMs.
- **Mitigations:**
  - Custom Android foreground service per TD-006 with OEM-specific battery-optimisation onboarding.
  - Persistent user-visible notification with a live link-quality indicator.
  - The supported-OEM matrix is part of labelling; OEMs outside the matrix get an explicit warning at onboarding.
  - Periodic liveness counter written to the safety log; gaps are visible in history.
- **Residual risk:** bounded by the supported-OEM matrix.

### HAZ-DATA-001 — Safety event log lost or tampered with
- **What goes wrong:** the record of a critical event cannot be produced, or it disagrees with what actually happened.
- **Severity:** critical (for post-event review and regulatory defence).
- **Likelihood:** rare.
- **Mitigations:**
  - Append-only native event log with per-entry signing (TD-005).
  - Dialler refuses to dial without a log entry (TD-007).
  - Backup-exclusion flag set so the log is not silently lost in a cloud-backup wipe/restore cycle.
- **Residual risk:** very low.

### HAZ-DATA-002 — User data leaked outside the device
- **What goes wrong:** physiological data leaves the device contrary to the on-device-only posture.
- **Causes considered:** transitive dependency phones home; logging library uploads diagnostics; future cloud feature smuggled in.
- **Severity:** serious (privacy and regulatory).
- **Likelihood:** rare.
- **Mitigations:**
  - Network egress is disallowed at the app-permissions level except for app/firmware updates over signed channels.
  - Dependency-review policy in `engineering-rules.md`: no transitive dependency that opens a network socket is admitted without a Safety + Regulatory review.
  - SBOM checked at release.
- **Residual risk:** very low.

### HAZ-UX-001 — Cancel UI not perceivable
- **What goes wrong:** the user does not see / hear / feel the cancel prompt and the cancel window elapses without their input.
- **Severity:** serious (cascades into HAZ-DIAL-001 or HAZ-DIAL-002 depending on context).
- **Likelihood:** occasional.
- **Mitigations:**
  - Cancel screen runs above lockscreen and DND; uses sound, haptic, and visual together.
  - Accessibility: screen-reader path, high-contrast path, reduced-motion path covered.
  - Summative usability evaluation in Phase 4.
- **Residual risk:** bounded by the usability evaluation.

### HAZ-SEC-001 — Pairing hijack or spoofed device
- **What goes wrong:** the app pairs with or accepts frames from a non-Guardian device.
- **Severity:** serious.
- **Likelihood:** rare.
- **Mitigations:**
  - Service-UUID + characteristic-set + device-name validation at pair time (already in the prototype design); production hardware additionally carries a per-device identity that the app validates on first pair and refuses to silently change afterwards.
  - Threat model maintained from Phase 1; penetration test in Phase 3.
- **Residual risk:** low.

### HAZ-OPS-001 — Field-update breaks a fielded device
- **What goes wrong:** an OTA app or firmware update degrades safety behaviour on a user's device.
- **Severity:** serious to critical depending on what regresses.
- **Likelihood:** rare but high-impact.
- **Mitigations:**
  - Updates are gated on the validation-harness regression report.
  - Phased rollout with a kill-switch on the release channel.
  - Firmware updates require user confirmation and a known-good fallback.
  - Each update produces a release-evidence bundle (per `engineering-rules.md`).
- **Residual risk:** low after process is operational.

---

## Conventions

- **Source tagging.** A declaration that contributes to a hazard mitigation is tagged with `@hazard HAZ-AAA-NNN` in its block comment. The `traceability` CLI lists every hazard and the files that reference it.
- **Test tagging.** Tests that exist *because of* a hazard carry the same tag in their description. CI fails if any locked hazard has zero tagged tests once the corresponding module is past v1.
- **Adding a hazard.** Open a PR that adds a new entry. Severity, likelihood, and residual risk are reviewed by the Safety workstream owner. New hazards in `HAZ-DIAL` require dual review.
- **Closing a hazard.** Hazards are not closed; they are mitigated, with residual risk recorded. A hazard whose residual risk is `accepted-with-evidence` carries a reference to the evidence in the release-evidence bundle.
