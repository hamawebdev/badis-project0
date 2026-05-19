**GUARDIAN AI SYSTEM TECHNICAL SPECIFICATION**

*Production Blueprint, Telemetry Architecture, & Edge-AI Pipeline Code Analysis*

**――――――――――――――――――――――――――――――――――――――――――――――――――――――――――**

# **1\. System Architecture and Data Ingestion Pipeline**

The Guardian AI ecosystem functions as an ultra-stable, real-time reactive telemetry workstation designed to capture, clean, process, and map high-frequency physiological cardiovascular streams transmitted from a custom ESP32 physical edge computing node over Bluetooth Low Energy (BLE). The application framework ensures that critical biological tracking functions remain fully decoupled from non-deterministic UI frame-rendering actions, minimizing data point loss or memory leak issues during long monitoring runs.

Data traverses the multi-tiered software loop through a strictly synchronous, highly deterministic pipeline mapped linearly below:

**\[ ESP32 Hardware Peripheral Node \]**  
       │  
       ▼  (Raw CSV Byte Stream over Non-Deterministic BLE MTU Segments)  
**\[ BLEService Engine (ble\_service.dart) \]**  
       │  (Reconstitutes Fragmented Packages / Accumulates Stream via String Ingestion Buffer)  
       ▼  
**\[ MedicalEngine Analyzer (medical\_engine.dart) \]**  
       │  (Tokenizes CSV Elements, Runs TFLite Mathematical Inference & Tracks Base Learning)  
       ▼  
**\[ GuardianMain State Orchestrator (main.dart) \]**  
       │  (Manages System Hardware Hooks, Handles Direct Call Relaying, Intercepts Hazards)  
       ▼  
**\[ GuardianInterface Presenter (interface.dart) \]**  
       └──► \[ EcgPainter Vector Canvas Engine \]  
       └──► \[ PoincarePainter Non-Linear Statistical Phase Coordinates Renders \]

# **2\. Comprehensive File-by-File Technical Deep Dive**

## **A. main.dart — Core Application Orchestrator & Permissions Lifecycle Manager**

The main.dart file serves as the framework's bootstrapping orchestrator and operating-system lifecycle coordinator. It assumes responsibility for bootstrapping the execution context, acquiring structural native hardware permissions, declaring low-level execution assertions, and managing thread-safe application layout state transformations via property injection.

* **Asynchronous Permission Acquisition Matrix:** During the execution of initializeSystem(), the engine blocks application execution to systematically query a full matrix of critical native operating system authorizations using permission\_handler. It commands bluetoothScan and bluetoothConnect to read hardware identities, bluetoothAdvertise to handle peripheral handshakes, locationWhenInUse to unlock BLE radio accessibility on Android/iOS environments, and phone to allow system-level execution authority to fire manual and automated outbound dialers.  
* **Hardware Resource Assertion Lock (Wakelock):** The entry loop makes an explicit structural execution call to WakelockPlus.enable(). Because this app operates as a critical real-time clinical telemetry tracker, background operating system resource trimming, power-saving screen dimming, or thermal CPU throttling would cause a total loss of telemetry continuity. This code asserts an infrastructure-level power state override.  
* **The Monolithic Ingestion Bridge:** The concrete GuardianMainState widget binds the autonomous data ingestion thread to the UI state tracking tree by passing a tightly bound execution closure block into the BLEService hook:

ble.onPacketReceived \= (String packet) async {  
  medical.processPacket(packet); // Pushes directly into the DSP Matrix  
  await checkEmergency();        // Synchronously validates emergency indicators  
  if (mounted) setState(() {});  // Requests UI tree component reconstruction  
};

* **Automated Telephony Relaying Architecture:** The state monitoring routine checkEmergency() acts as an automated software-to-hardware emergency interceptor. When medical.isCritical() evaluates to true, the system skips standard user-confirmation models and leverages FlutterPhoneDirectCaller.callNumber() to route an unprompted telephone call immediately to the safety number. It deploys a localized software debounce flag (callingNow) and a 20-second execution lock to protect the native OS calling stack from being flooded by high-frequency layout refreshes.

## **B. ble\_service.dart — Fault-Tolerant, Self-Healing Communication Driver**

The ble\_service.dart layer configures and encapsulates the flutter\_blue\_plus framework into an asynchronous, robust telemetry link specifically hardened against physical radio dropouts, multi-path fading, and peripheral device drops.

* **Target Perimeter Filtering:** The discovery module implements explicit OS-level perimeter scanning using service UUID filtering (serviceUUID: 4fafc201-...). Within the telemetry stream receiver, it validates that peripheral identifiers match the hardware identity platform name string "ESP32\_GUARDIAN", isolating it from ambient wireless interference.  
* **String Reconstitution & Buffer Accumulator Loop:** Because Bluetooth packets are divided and limited at the radio's MTU layers, data streams are non-deterministically chopped into fragmented byte arrays. Attempting to parse strings directly from partial notification objects results in parsing errors. This driver resolves the issue by streaming incoming characters into a long-form string buffer accumulator (packetBuffer) and slicing it using structured newline processing:

packetBuffer \+= text;  
while (packetBuffer.contains('\\n')) {  
  final idx \= packetBuffer.indexOf('\\n');  
  final packet \= packetBuffer.substring(0, idx);  
  packetBuffer \= packetBuffer.substring(idx \+ 1);  
  final clean \= packet.trim();  
  if (clean.isNotEmpty) onPacketReceived?.call(clean);  
}

| *CRITICAL PRODUCTION FIX NOTE: This explicit newline-delimited accumulator represents the primary stabilization fix for ESP32 systems. Without this mechanism, high-frequency telemetry tracking risks parsing failures and fatal JSON/CSV application exceptions.* |
| :---- |

* **Dual-Layered Watchdog Interception Engine:** To ensure absolute operational autonomy during multi-day clinical monitoring runs, the service establishes two distinct verification mechanisms:  
    1\. Reactive Connection-State Observers: Subscribes to targetDevice.connectionState. Upon tracking a .disconnected event, it tears down subscriptions and invokes a reconnect sequence.  
    2\. Active Heartbeat Hardware Watchdog: Spawns a background Timer.periodic tracking loop checking conditions every 5 seconds. If the OS states the connection is open, but the timestamp delta (DateTime.now().difference(lastPacket)) crosses 10 seconds, it explicitly breaks the connection and forces a hard reset.

## **C. medical\_engine.dart — Biomedical DSP Processing & Localized Edge Machine Learning**

The medical\_engine.dart module serves as the primary scientific, mathematical, and algorithmic execution center of the system, transforming raw serialized token arrays into formatted bio-metrics and executing edge intelligence.

* **High-Speed Token Isolation Matrix:** The incoming string records are tokenized by parsing a concrete 9-column comma-separated data structure: \[ECG, Heart Rate, HRV, SpO2, QRS, SD1, SD2, Approximate Entropy, Motion Activity Index\].  
* **Mathematical Transformation Formulas:** Raw telemetry formats are normalized into standardized medical notation scales. For example, incoming fractional seconds tracking QRS widths are multiplied by 1000 to convert values directly into millisecond (ms) integers.  
* **Proxy Serum Potassium (K+) Estimation Logic:** Implements an advanced numerical proxy algorithm that infers systemic chemical shifts ($K^+$) by calculating ratios between non-linear heart rate dispersion data and localized depolarization times:

estPotassium \= 3.5 \+ (liveHRV / 200.0) \+ (liveQRS / 2000.0)

* **Temporal Baseline Learning Windows:** During the initial 120 minutes of system engagement (or until sampleCount matches the 5,000 package calibration threshold), the application builds a personalized baseline. It tracks baseline Poincaré coordinate spreads and builds an exact mathematical baseline average of standard heart rhythm tracks.  
* **Localized TFLite Neural Network Inference:** Once calibration stabilizes, a localized convolutional neural network model file (model.tflite) is engaged directly on the phone processor via tflite\_flutter interpreters. It constructs an entry tensor array shaped exactly as \[1, 3\] representing standard operational changes: \[\[Live HR \- Baseline HR, Live HRV, Live SpO2\]\]. The model evaluates these dimensions and maps out expected cardiac states. The tracking variable aiShift is computed as:

aiShift \= liveHR \- (baselineHR \+ ModelOutput)

* **Deterministic Fixed-Bound Heap Controls:** To ensure runtime reliability, the engine restricts visualization buffers (ecgData at 180 slots, livePoints at 120 coordinates) using explicit length checks. Inserting a new entry forces an immediate removeAt(0) execution. This stabilizes heap bounds and ensures memory consumption remains static during long-form deployments.

## **D. interface.dart — UI Layout Layout Architecture & Low-Level Canvas Graphics**

The interface.dart module establishes the presentation landscape. It organizes UI workflows through a four-stage IndexedStack array that maintains state metrics across navigation updates, and renders live high-frequency medical telemetry waveforms using direct canvas drawing techniques.

* **High-Frequency Waveform Rendering (EcgPainter):** Converts structural signal values into a continuous line graph across the screen canvas. It maps out sequential double arrays into 2D drawing targets across explicit mathematical dimensions:

X\_i \= (Canvas Width / Array Length) \* i  
Y\_i \= (Canvas Height / 2\) \- (ECG Signal Point \* 40\)

* **Non-Linear Poincaré Map Visualization (PoincarePainter):** Renders structural heart rate variability by tracking short-term change coefficients ($SD\_1$) against long-term variations ($SD\_2$). It handles baseline profiles in a semi-transparent blue tint and live track coordinates in bright red vector paths. It matches coordinates into screen spaces using standard inverse positioning equations:

Point\_render \= (dx \* 2, Canvas Height \- (dy \* 2))

# **3\. Component Responsibility Matrix**

| Component | Operational Role | Core Dependencies | Outputs Generated |
| ----- | ----- | ----- | ----- |
| **main.dart** | Lifecycle Orchestrator, Hardware Permissions & Relay Call Manager | permission\_handlerwakelock\_plus | UI tree layout state changes, direct native emergency phone operations |
| **ble\_service.dart** | Bluetooth Stream Management, Connection Stability and Packet Reconstruction | flutter\_blue\_plusdart:async | Reconstituted clean newline-delimited textual records lines |
| **medical\_engine.dart** | Bio-Metric Transformation Matrix, DSP Filtering & On-Device TFLite AI Inference | tflite\_flutterdart:math | Normalized health parameters indicators, predictive shift alarms, safety states |
| **interface.dart** | Multi-Page Presentation Views, High-Frequency Visual Painters Drawing | dart:ui Vector Layer | Real-time interactive dashboard displays, canvas graphic ECG monitors |

