# Guardian AI — Production Wearable Hardware Requirements (Draft)

**Purpose:** specify what the production-track wearable must do, must not do, and must withstand, so the Hardware workstream can begin a credible component-selection and concept-design pass. Closes ticket **E1.13**.

**Status:** v0 — market-agnostic where possible. Standards are referenced by family (e.g. "IEC 60601-1") without committing to a market-specific revision until the launch market is locked. The form-factor decision (chest patch vs. wristband vs. other) is intentionally **open** — this spec records requirements that apply to *both* candidate form factors, and flags items that depend on the choice.

**Owner:** Hardware workstream (`@hw-owner`), with sign-off from `@regulatory-owner` and `@safety-owner`. Reviewed by `@firmware-owner` for firmware feasibility and by `@algo-owner` for signal-quality fitness.

**Linked controlled documents:**
- `technical-decisions.md` (TD-001 platform, TD-003 wire frame)
- `intended-use.md` §1, §5, §6 (classification, warnings, use environment)
- `data-dictionary.md` (signal contract this hardware must satisfy)
- `risk-register.md` (hazards this hardware must mitigate)
- `Guardian_AI_Technical_Implementation_Plan.md` §5 (Hardware workstream scope)

---

## 1. Scope

This document specifies the **production-track** wearable. The existing ESP32 prototype (`firmware/esp32-research/`) is a research platform only and is **not** subject to these requirements (`technical-decisions.md` TD-001 hardware two-track decision).

**In scope:**
- Functional signal-acquisition requirements (what the device measures and at what fidelity).
- Power, wireless, packaging, electrical-safety, biocompatibility, EMC, and environmental requirements.
- Wear, fit, and skin-contact requirements common to both candidate form factors.
- Requirements that constrain the firmware contract (wire frame, BLE characteristic set, OTA update).

**Out of scope:**
- Final component selection (vendor, AFE part number, MCU SoC, radio module). Settled by the Hardware workstream during ticket E1.14.
- Industrial design / aesthetics. Settled in Phase 3.
- Manufacturing process and yield assumptions. Settled in Phase 5 (E5.1).

---

## 2. Functional requirements (signal acquisition)

The wearable must acquire and transmit every field defined in `data-dictionary.md` §2. These functional targets apply.

### 2.1 ECG (F01)

- **Sampling rate:** ≥ 200 Hz target. The exact value is locked once the AFE is selected; this spec requires no less than 200 Hz on the wire.
- **Dynamic range:** at minimum −10 mV to +10 mV (covering the data-dictionary hard-reject envelope); preferred −5 mV to +5 mV with a documented saturation behaviour outside.
- **Resolution:** ≥ 12 bits effective. The on-wire encoding (int16 with a 0.001 mV/LSB scale, per `data-dictionary.md` §2 F01) is the **minimum** representable resolution; the AFE may oversample to a higher internal resolution.
- **Bandwidth:** at minimum the standard diagnostic ECG bandwidth (0.05–150 Hz) at −3 dB. Notch / band-stop filtering, if any, is documented in the firmware design record and must not remove physiological information used by the arrhythmia detector.
- **Common-mode rejection:** sufficient to keep mains-frequency interference below a level that does not bias R-peak detection at the data-dictionary hard-reject bounds; specific CMRR target set with AFE selection.
- **Electrode count:** single-lead is acceptable for the v1 indication set; multi-lead is **out of scope** for v1 (`intended-use.md` §6).

### 2.2 Derived metrics (F02–F09)

- **Cadence:** 1 Hz on the wire.
- **Computation:** F02–F09 are computed **on-device** (firmware-side). The mobile app does *not* derive HR or HRV from raw ECG in v1 — that path is reserved for the validation harness and for any future "research mode" feature, both of which are out of scope here.
- **Rolling windows:** the firmware design record documents window length and update cadence per field. Windows must be bounded; computation must run in deterministic time.
- **Channel availability:** HR (F02) is required at every emitted frame after calibration; HRV/SD1/SD2/ApEn may be absent during the warm-up window or under sustained motion (see §2.4).

### 2.3 Motion / activity (F09)

- A 3-axis IMU sampled at a cadence sufficient to drive the activity index in `data-dictionary.md` field F09.
- **Purpose:** gating signal for `packages/baseline` and `packages/arrhythmia`, not a clinical output (`intended-use.md` §1 — motion is not part of the indication set).
- **Calibration:** the activity-class to numeric-index mapping is firmware-side and documented in the algorithm design record.

### 2.4 Acquisition behaviour under fault conditions

- **Electrode-off / poor contact detection.** The wearable detects open-circuit or poor-contact conditions and signals them via a frame flag bit (allocated in `packages/telemetry/src/constants.ts` under the `flags u8` byte). The behaviour is observable telemetry, not a fatal error.
- **Saturation.** ECG values that exceed the AFE's linear range are emitted as the saturated boundary value and flagged.
- **Loss-of-lock recovery.** If derived metrics enter an invalid regime (e.g. all R-peaks missed for a window), the firmware emits the previous valid value with a *stale* flag for a documented hold-over period, then suppresses the field.

---

## 3. Wear, fit, and skin-contact requirements

These apply to **both** candidate form factors. Form-factor-specific items are flagged.

### 3.1 Adhesion and retention

- **Continuous-wear target:** at least the user's defined daily wear pattern (target 23 hours / 24, with a charging gap). Form-factor-specific: a chest patch's retention is adhesive; a wristband's is a strap.
- **Skin preparation:** no requirement that the user shave, exfoliate, or apply gel beyond what is documented in the IFU.

### 3.2 Biocompatibility

- Skin-contact materials conform to ISO 10993-1 evaluation, with the specific test set (cytotoxicity, sensitisation, irritation) selected per the device's contact duration (long-term, prolonged skin contact). Final scope is locked with the launch-market regulator review.
- A documented allergens disclosure for the IFU.

### 3.3 Ingress protection

- **Splash:** at minimum IPX4-equivalent. The user can wash their hands without removing the device.
- **Sweat:** documented sweat resistance for the daily-wear envelope.
- **Bathing / immersion:** if claimed, IP-rating is independently tested. **Recommended default:** *no* bathing/immersion claim in v1; user removes the device for showering.

### 3.4 Mechanical comfort

- Edge profile, weight, and skin-pressure targets recorded once the form factor is locked.
- Charging interface must not require the user to remove or scrub the wearable in a way that disturbs a learned baseline.

---

## 4. Power

- **Continuous-monitoring uptime per charge:** ≥ 24 h with the v1 sampling profile (ECG ≥ 200 Hz + 1 Hz derived + 1 Hz IMU + BLE notifications). Stretch target: ≥ 48 h.
- **Time-to-full-charge:** ≤ 60 minutes from < 10 % to 100 %. Quick-charge target (≥ 4 hours of monitoring): ≤ 15 minutes.
- **Battery chemistry:** rechargeable Li-ion / Li-polymer with a documented cycle life consistent with the supported product lifetime.
- **Low-power posture:** when not paired or not in active monitoring, deep-sleep current is bounded such that the device retains at least one week of self-discharge headroom.
- **Battery-low behaviour:** the device emits a `low-battery` flag (allocated in the frame's `flags u8`) and an audible/haptic-equivalent on the wearable if appropriate. The app surfaces a persistent banner.
- **Battery-critical behaviour:** below a documented threshold, the device transmits a *final* low-battery telemetry frame and gracefully suspends acquisition. Acquisition is not silently dropped.

---

## 5. Wireless

### 5.1 Radio

- **Standard:** Bluetooth Low Energy 5.0 or later. 5.1+ preferred for the Direction Finding hooks (future-proofing only; not required by the v1 feature set).
- **Pairing model:** a documented pairing flow that surfaces a unique per-device identity. Pairing must defend against silent reassignment of the identity post-pair (HAZ-SEC-001 mitigation). The exact mechanism is firmware-side and documented in the cybersecurity threat model.
- **Encryption:** link-layer encryption (LE Secure Connections) is mandatory for any production-track build.

### 5.2 Throughput and MTU

- Sufficient sustained throughput to deliver every frame generated under §2 without buffer overflow on the wearable side, accounting for typical OEM Android BLE stalls. The number is a derived requirement; the firmware design record records the headroom.
- **MTU negotiation:** the firmware requests an MTU large enough to hold a full v1 binary frame in a single notification; reconstitution at the receiver (`modules/ble-link`) tolerates fragmentation regardless (HAZ-LINK-002 mitigation).

### 5.3 Range and radiation

- **Indoor range:** sufficient for typical home use (phone in pocket, on a bedside table, across a small room). Specific number locked with antenna selection.
- **SAR / radio compliance:** per the launch market's radio rules (FCC Part 15, CE RED, etc.). The exact test set is part of the Phase 4 hardware verification (ticket E4.x — to be filed under V&V).

### 5.4 OTA / firmware update

- The wearable supports a controlled firmware-update path with cryptographic signature verification of update payloads. Unsigned or signature-mismatching payloads are refused (HAZ-OPS-001 mitigation).
- A known-good rollback partition or equivalent recovery mechanism exists. A failed update does not brick a fielded device.
- The update flow surfaces user-visible progress and requires user confirmation before installation (`engineering-rules.md` §8.3).

---

## 6. Electrical safety

- The device conforms to the relevant IEC 60601-1 family (general medical electrical equipment safety) and the applicable collateral standards for body-worn battery-powered devices.
- Patient leakage current bounded under both normal and single-fault conditions per the relevant standard.
- Charging contact and circuit are isolated from the patient-applied part.
- A documented Single-Fault Condition analysis is part of the hardware design record.

---

## 7. EMC

- The device conforms to the relevant IEC 60601-1-2 family (medical EMC) for the product's intended use environment (home / public).
- Immunity targets cover the typical RF and electrostatic environment the user moves through; the exact test levels follow the standard's classification for body-worn portable devices.
- Emissions are within the radio-rule limits of the launch market.

---

## 8. Environmental

- **Operating temperature:** at minimum 0 °C to +40 °C ambient on-body; preferred −10 °C to +45 °C for outdoor use.
- **Storage temperature:** the standard wide-range envelope (typically −20 °C to +60 °C, locked with battery chemistry).
- **Humidity:** non-condensing 10 %–90 %.
- **Drop:** the device survives a documented drop height onto a hard floor without functional regression (target ≥ 1.0 m).
- **Vibration / shock:** survives typical activities of daily living without functional regression.

---

## 9. Identity, marking, and traceability

- **Unique device identifier (UDI):** every production unit carries a globally unique identifier compatible with the launch-market's UDI rules.
- **Lot / batch traceability:** the manufacturing build record links a UDI to a manufacturing lot and a firmware version.
- **External marking:** complies with the launch-market's labelling rules (CE, FCC, country-specific marks).
- **Internal identity:** the UDI and firmware version are readable over BLE so the app can record them in the safety event log.

---

## 10. Constraints from the four pillars

This spec must satisfy every constraint imposed by the four product pillars (`Guardian_AI_Technical_Implementation_Plan.md` §3):

- **Sensing & communication:** acquisition meets §2; wireless meets §5; the frame contract (TD-003) is mirrored exactly.
- **Intelligence:** the device emits the 9 channels of `data-dictionary.md` at the cadences defined here, with the plausibility envelope honoured before transmission.
- **Safety & emergency response:** the device exposes a continuous liveness signal (the heartbeat consumed by `modules/foreground-service`) so the app's `packages/safety` can detect a stale link (TD-007 fail-closed rule).
- **User-facing layer:** the device exposes its battery state, electrode-contact state, and pairing identity in a way the app can render without re-deriving from raw signals.

---

## 11. Constraints from the risk register

The spec exists, in part, as the mitigation half of several hazards:

- **HAZ-LINK-001 (silent link loss):** §5.2 + a wearable-side liveness emit so the app's active watchdog can detect a stalled link even when the OS reports the connection open.
- **HAZ-LINK-002 (frame corruption parsed as valid):** §5.2 + the CRC trailer in TD-003.
- **HAZ-DET-001 (missed critical arrhythmia):** §2 acquisition fidelity, §2.4 saturation/loss-of-lock behaviour, electrode-contact surfacing.
- **HAZ-BG-001 (OS kills the foreground service):** §5 liveness emit (the foreground-service notification reflects link state, which depends on a real heartbeat from the wearable).
- **HAZ-SEC-001 (pairing hijack):** §5.1 unique per-device identity + LE Secure Connections.
- **HAZ-OPS-001 (field update bricks a device):** §5.4 signed updates + rollback.

---

## 12. Decision gates (must close before component selection)

The following items are decision gates that the Hardware workstream must close before locking a vendor or a part. Each maps to a section above.

1. **Form factor** — chest patch vs. wristband vs. other. Affects §2 (electrode placement & lead derivation), §3 (adhesion vs. strap, ingress), §4 (battery volume), §9 (UDI surface), and the IFU language.
2. **ECG AFE sample rate, resolution, and bandwidth final values** — anchors §2.1 specifics.
3. **Battery chemistry, capacity, and protection circuit** — anchors §4.
4. **Radio module** with existing certification evidence for the launch market — anchors §5 and §7.
5. **Charging mechanism** — anchors §3.4 and §4.

Each gate closes with a written rationale recorded in `documents/technical-decisions.md` as a new TD-xxx entry.

---

## 13. Verification plan summary (cross-reference)

Each requirement category above maps to a verification activity in Phase 3 / Phase 4:

| Requirement category | Verification activity | Phase | Ticket |
|----------------------|-----------------------|-------|--------|
| §2 (acquisition fidelity) | Bench replay + production-hardware bridge validation | 3 | E3.1, E3.2 |
| §3 (wear, biocompat) | Skin-contact biocompatibility test set; wear-time pilot | 3, 4 | E4.x (filed at Phase 4 entry) |
| §4 (power) | Bench-measured battery life under the v1 profile; thermal | 3 | E3.x |
| §5 (wireless) | Loopback BLE test + on-OEM uptime regression matrix | 2, 3 | E2.5, E2.12 |
| §6 (electrical safety) | IEC 60601-1 test campaign | 4 | E4.x |
| §7 (EMC) | IEC 60601-1-2 test campaign | 4 | E4.x |
| §8 (environmental) | Drop / temp / humidity test set | 4 | E4.x |
| §9 (identity, marking) | Manufacturing-record audit | 5 | E5.1 |
| §10 (pillar constraints) | Per-pillar review + tracelink check | 4 | E4.1 |
| §11 (hazard mitigations) | Risk-register residual-risk update | 4 | E4.1 |

Specific Phase 4 test tickets are filed at Phase 4 entry once the launch market is locked, since the exact test set depends on which standards version applies.

---

## 14. Open items

- **Launch market** (drives every "applicable standard" reference in this document). Closes in Phase 0.
- **Form factor** (drives §3, §4, §9). Closes in Phase 1 / early Phase 2.
- **ECG sample rate, dynamic range, resolution final values** (drives §2.1). Closes with AFE selection.
- **Wear-time envelope and bathing claim** (drives §3.3). Closes with industrial-design pass in Phase 3.
- **OTA update signing scheme** (drives §5.4). Closes with the cybersecurity threat-model work in E2.14 / E3.4.
- **Drop height target** (drives §8). Closes with industrial-design pass.
- **Specific IEC 60601-1 collateral standards in scope** (drives §6). Closes with the regulatory consultant in Phase 0 / Phase 1.
