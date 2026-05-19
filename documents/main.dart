// ======================================================
// GUARDIAN AI
// MAIN.DART
// ======================================================

import 'package:flutter/material.dart';

import 'package:flutter_phone_direct_caller/flutter_phone_direct_caller.dart';

import 'package:permission_handler/permission_handler.dart';

import 'package:wakelock_plus/wakelock_plus.dart';

// ======================================================
// IMPORTS
// ======================================================

import 'ble_service.dart';

import 'medical_engine.dart';

import 'interface.dart';

// ======================================================
// MAIN
// ======================================================

void main() async {
  WidgetsFlutterBinding.ensureInitialized();

  runApp(const GuardianApp());
}

// ======================================================
// APP
// ======================================================

class GuardianApp extends StatelessWidget {
  const GuardianApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      debugShowCheckedModeBanner: false,

      theme: ThemeData.dark(),

      home: const GuardianMain(),
    );
  }
}

// ======================================================
// MAIN PAGE
// ======================================================

class GuardianMain extends StatefulWidget {
  const GuardianMain({super.key});

  @override
  State<GuardianMain> createState() =>
      _GuardianMainState();
}

class _GuardianMainState
    extends State<GuardianMain> {
  // ======================================================
  // SERVICES
  // ======================================================

  final BLEService ble = BLEService();

  final MedicalEngine medical =
      MedicalEngine();

  // ======================================================
  // UI
  // ======================================================

  int pageIndex = 0;

  // ======================================================
  // EMERGENCY
  // ======================================================

  String emergencyNumber = "";

  String emergencyStatus = "";

  bool callingNow = false;

  // ======================================================
  // INIT
  // ======================================================

  @override
  void initState() {
    super.initState();

    initializeSystem();
  }

  // ======================================================
  // INITIALIZE
  // ======================================================

  Future<void> initializeSystem() async {
    // ======================================================
    // PERMISSIONS
    // ======================================================
await Future.delayed(const Duration(seconds: 1));
    await [
  Permission.bluetoothScan,
  Permission.bluetoothConnect,
  Permission.bluetoothAdvertise, // ✅ ADD THIS
  Permission.locationWhenInUse,   // ✅ better than location
  Permission.phone,
  Permission.notification,
].request();
final statusScan = await Permission.bluetoothScan.status;
final statusConnect = await Permission.bluetoothConnect.status;

if (!statusScan.isGranted || !statusConnect.isGranted) {
  debugPrint("BLE PERMISSIONS NOT GRANTED");
  return;
}

    // ======================================================
    // KEEP SCREEN ON
    // ======================================================

    await WakelockPlus.enable();

    // ======================================================
    // LOAD AI MODEL
    // ======================================================

    await medical.initializeAI();

    // ======================================================
    // BLE CALLBACK
    // ======================================================

    ble.onPacketReceived =
        (String packet) async {
      // ======================================================
      // SEND TO MEDICAL ENGINE
      // ======================================================

      medical.processPacket(packet);

      // ======================================================
      // CHECK EMERGENCY
      // ======================================================

      await checkEmergency();

      // ======================================================
      // UPDATE UI
      // ======================================================

      if (mounted) {
        setState(() {});
      }
    };

    // ======================================================
    // START BLE
    // ======================================================

    if (await Permission.bluetoothScan.isGranted &&
    await Permission.bluetoothConnect.isGranted) {
  await ble.initializeBLE();
} else {
  debugPrint("BLE NOT STARTED - PERMISSION DENIED");
}

    if (mounted) {
      setState(() {});
    }
  }

  // ======================================================
  // EMERGENCY LOGIC
  // ======================================================

  Future<void> checkEmergency() async {
    // USE ENGINE STATUS

    emergencyStatus =
        medical.emergencyStatus;

    // AVOID MULTIPLE CALLS

    if (callingNow) return;

    // ======================================================
    // CRITICAL CONDITION
    // ======================================================

    if (medical.isCritical() &&
        emergencyNumber.isNotEmpty) {
      try {
        callingNow = true;

        emergencyStatus =
            "CRITICAL MEDICAL EVENT DETECTED";

        if (mounted) {
          setState(() {});
        }

        await FlutterPhoneDirectCaller
            .callNumber(
          emergencyNumber,
        );

        await Future.delayed(
          const Duration(seconds: 20),
        );

        callingNow = false;
      } catch (e) {
        debugPrint(
          "CALL ERROR: $e",
        );

        callingNow = false;
      }
    }
  }

  // ======================================================
  // TEST SOS
  // ======================================================

  Future<void> testSOS() async {
    if (emergencyNumber.isEmpty) {
      return;
    }

    try {
      await FlutterPhoneDirectCaller
          .callNumber(
        emergencyNumber,
      );
    } catch (e) {
      debugPrint(
        "TEST CALL ERROR: $e",
      );
    }
  }

  // ======================================================
  // UI
  // ======================================================

  @override
  Widget build(BuildContext context) {
    return GuardianInterface(
      // ======================================================
      // PAGE
      // ======================================================

      pageIndex: pageIndex,

      onPageChanged: (i) {
        setState(() {
          pageIndex = i;
        });
      },

      // ======================================================
      // BLE
      // ======================================================
      bleService: ble,
      deviceStatus: ble.deviceStatus,

      isConnected: ble.isConnected,

      // ======================================================
      // MEDICAL DATA
      // ======================================================

      liveHR: medical.liveHR,

      liveHRV: medical.liveHRV,

      liveSpO2: medical.liveSpO2,

      liveQRS: medical.liveQRS,

      aiShift: medical.aiShift,

      estPotassium:
          medical.estPotassium,

      // ======================================================
      // BASELINE
      // ======================================================

      baselineReady:
          medical.baselineReady,

      sampleCount:
          medical.sampleCount,

      // ======================================================
      // ECG
      // ======================================================

      ecgData: medical.ecgData,

      // ======================================================
      // POINCARE
      // ======================================================

      livePoints: medical.livePoints,

      baselinePoints:
          medical.baselinePoints,

      // ======================================================
      // EMERGENCY
      // ======================================================

      emergencyNumber:
          emergencyNumber,

      emergencyStatus:
          emergencyStatus,

      onEmergencyChanged: (v) {
        setState(() {
          emergencyNumber = v;
        });
      },

      onTestSOS: testSOS,
    );
  }

  // ======================================================
  // DISPOSE
  // ======================================================

  @override
  void dispose() {
    ble.dispose();

    medical.dispose();

    WakelockPlus.disable();

    super.dispose();
  }
}