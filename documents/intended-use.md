# Guardian AI — Intended Use (Draft)

**Status:** v0 draft. Market-agnostic structure; market-specific wording inserted after the launch market is locked in Phase 0. This document anchors every downstream artefact (labelling, IFU, clinical evaluation, V&V protocols, risk register, marketing claims).

**Owner:** Quality, Regulatory & Clinical Affairs workstream.

**Linked controlled documents:**
- `technical-decisions.md`
- `risk-register.md`
- `data-dictionary.md`
- `glossary.md`

> **Notice to regulators reading this draft:** terms in **bold** that map to glossary entries carry the meaning defined in `glossary.md`. Bracketed `[…]` placeholders are pending market-specific decisions. Each placeholder has a corresponding open item in §7.

---

## 1. Product identification

- **Product name:** Guardian AI.
- **Components:**
  1. A wearable medical device that captures cardiovascular telemetry continuously and transmits it via Bluetooth Low Energy to a paired mobile device.
  2. A regulated mobile application (Software as a Medical Device) running on **Android** that receives, processes, displays, and acts on that telemetry.
- **Hardware classification claim:** [to be confirmed by market — typically Class IIa or equivalent for a continuous ambulatory cardiac monitor].
- **Software classification claim:** [to be confirmed by market — typically Class IIa SaMD or equivalent for a tool that detects arrhythmias and alerts the user / caregiver].

---

## 2. Intended use (statement of record)

Guardian AI is intended to:

1. **Continuously acquire** single-lead electrocardiogram (ECG) and complementary cardiovascular signals from the wearable device while the user is wearing it.
2. **Learn the user's personal cardiac baseline** during a bounded, supervised calibration period and refine that baseline through documented recalibration triggers.
3. **Detect on-device** the presence of one or more of the targeted arrhythmias listed under §3 (**Indications for Use**) and surface those detections to the user through the paired mobile application.
4. **Initiate a tiered emergency-response sequence** when a detection meets the policy criteria for a **critical event**, beginning with a user-cancellable alert and proceeding, if uncancelled, to dial pre-configured personal contacts followed (only if the user's jurisdiction can be unambiguously resolved) by the locally appropriate public-emergency number.
5. **Record locally** every critical event, dial attempt, dial outcome, and cancellation in an append-only safety event log accessible only to the user, for their later review or for sharing with a clinician at the user's discretion.

Guardian AI is **not** intended to:

- Replace professional medical evaluation, monitoring, or treatment.
- Provide diagnosis of any condition other than the targeted arrhythmias defined in §3.
- Operate as a continuous-monitoring device while the user is not wearing the device.
- Transmit user data to any third party except as initiated and explicitly authorised by the user.
- Operate as a primary emergency-response system in jurisdictions where automated dialling of public-emergency services is restricted or where the local public-emergency number cannot be resolved by the application.

---

## 3. Indications for Use

Guardian AI is indicated for use in:

- **Adults** (≥ 18 years of age) who are at elevated risk of, or are being monitored for, the following arrhythmias:
  - Atrial fibrillation (AFib);
  - Bradycardia (resting heart rate below the user's personal baseline lower bound, with detection-specific clinical criteria documented in the algorithm design record);
  - Tachycardia (resting heart rate above the user's personal baseline upper bound, with detection-specific clinical criteria documented in the algorithm design record);
  - Premature ventricular contractions (PVCs).

The indication is for **detection and notification**, not for diagnosis, treatment, or rule-out.

---

## 4. Contraindications

Guardian AI is contraindicated for:

- Use in patients with implanted active cardiac devices (pacemakers, implantable cardioverter-defibrillators) without consultation with the prescribing clinician.
- Use as the sole monitoring solution for patients in whom an arrhythmia has been clinically classified as immediately life-threatening; such patients require continuous in-hospital monitoring.
- Use on broken or compromised skin.
- Use by persons unable to understand or operate the cancel-window user interface (children below the indicated age range, persons with cognitive impairments that prevent perception of the alert, persons unable to operate a touchscreen).
- Use in environments specifically prohibiting Bluetooth radio emission.

---

## 5. Warnings and precautions

- Guardian AI is **not** a substitute for emergency medical care. Users in distress should seek emergency care directly whenever possible, regardless of device state.
- The automated dialling behaviour described in §2.4 has limitations: it depends on telephony availability, on at least one configured contact, on locale resolution succeeding, and on the device's foreground service being alive. These limitations are surfaced in-app and in the **IFU**.
- Calibration during illness, exertion, recent medication change, or stress can corrupt the personal baseline; the IFU instructs the user accordingly. See `risk-register.md#haz-base-001`.
- Detection performance depends on electrode contact, motion artefact, and signal quality; these are continuously surfaced as link-quality indicators in the app.
- The product is **on-device only**: no telemetry leaves the device by default. Users are responsible for any sharing of their data they initiate (see `glossary.md#data-wipe`, `glossary.md#release-evidence-bundle`).

---

## 6. User and use environment

- **Primary user:** an adult living independently or with light supervision, capable of operating an Android smartphone with their primary hand, capable of perceiving and responding to a full-screen alert with sound and haptic.
- **Secondary user (no separate UI in v1):** a clinician or caregiver who reviews the user's on-device history with the user present.
- **Use environment:** activities of daily living. Not for use in operating theatres, MRI suites, near defibrillators, or in environments where Bluetooth emission is prohibited.
- **Wear pattern:** intended for continuous wear, with explicit support for removal during charging, bathing (subject to the wearable's ingress-protection rating), and per-device-design exceptions documented separately.
- **Supported phones:** Android phones meeting the **supported-OEM matrix** documented under `engineering-rules.md` §7 and `risk-register.md#haz-bg-001`. Phones outside the matrix display a one-time warning at onboarding and are excluded from indications until validated.

---

## 7. Open items (close in Phase 0 before this draft is signed off)

- Launch market — drives §1 classification, §2 last-tier dialling language, §5 IFU rendering, §6 phone matrix.
- Final age-range and contraindication list — clinical advisory board sign-off.
- Wear form factor — chest patch vs. wristband vs. other; affects §5 warnings around skin contact, ingress, and motion.
- Reference dataset and adjudication protocol for the pivotal performance evaluation — clinical-led.
- Wording of the "automated emergency call" claim — must conform to the launch market's regulatory expectations for assistive vs. life-saving claims.
- Whether the v1 indication remains the full broad set (AFib + brady + tachy + PVCs) or whether the seed-round-optimised MVP launches with a narrower indication (AFib first, additions in a v1.1 supplement).

---

## 8. Sign-off (target)

This document is signed off as **v1** once:

- The launch market is locked.
- The clinical advisory board has reviewed and concurred with §2 and §3.
- The regulatory consultant has reviewed and concurred with §1 (classification claims) and §4 (contraindications).
- The risk register reflects every limitation and warning listed in §5 with a corresponding hazard entry.

Until then this document is **v0 draft** and may not be cited as the product's intended use in external communications.
