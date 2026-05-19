// ======================================================
// GUARDIAN AI
// MEDICAL ENGINE
// ======================================================

import 'dart:math';
import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:tflite_flutter/tflite_flutter.dart';

class MedicalEngine {
  // ======================================================
  // LIVE MEDICAL VALUES
  // ======================================================

  double liveHR = 0;

  double liveHRV = 0;

  double liveSpO2 = 0;

  double liveQRS = 0;

  double aiShift = 0;

  double estPotassium = 4.0;

  double sd1 = 0;

  double sd2 = 0;

  double entropy = 0;

  int motion = 0;

  // ======================================================
  // ECG BUFFER
  // ======================================================

  final List<double> ecgData =
      List.generate(180, (_) => 0);

  // ======================================================
  // POINCARE MAP
  // ======================================================

  final List<Offset> livePoints = [];

  final List<Offset> baselinePoints = [];

  // ======================================================
  // BASELINE LEARNING
  // ======================================================

  double hrSum = 0;

  int sampleCount = 0;

  double baselineHR = 0;

  bool baselineReady = false;

  DateTime? baselineStart;

  // ======================================================
  // EMERGENCY
  // ======================================================

  String emergencyStatus = "";

  // ======================================================
  // AI
  // ======================================================

  Interpreter? aiInterpreter;

  // ======================================================
  // INITIALIZE AI
  // ======================================================

  Future<void> initializeAI() async {
    try {
      aiInterpreter =
          await Interpreter.fromAsset(
        "model.tflite",
      );

      debugPrint("AI MODEL LOADED");
    } catch (e) {
      debugPrint(
        "AI LOAD ERROR: $e",
      );
    }
  }

  // ======================================================
  // PROCESS BLE PACKET
  // ======================================================

  bool processPacket(String raw) {
    try {
      final p = raw.trim().split(',');

      // ======================================================
      // EXPECTED FORMAT
      // ECG,HR,HRV,SPO2,QRS,SD1,SD2,ENTROPY,MOTION
      // ======================================================

      if (p.length < 9) {
        return false;
      }

      // ======================================================
      // ECG
      // ======================================================

      final ecg =
          double.tryParse(p[0]) ?? 0;

      // ======================================================
      // HEART
      // ======================================================

      liveHR =
          double.tryParse(p[1]) ?? 0;

      liveHRV =
          double.tryParse(p[2]) ?? 0;

      liveSpO2 =
          double.tryParse(p[3]) ?? 0;

      // ======================================================
      // QRS
      // ======================================================

      liveQRS =
          (double.tryParse(p[4]) ?? 0) *
              1000;

      // ======================================================
      // POINCARE
      // ======================================================

      sd1 =
          double.tryParse(p[5]) ?? 0;

      sd2 =
          double.tryParse(p[6]) ?? 0;

      // ======================================================
      // ENTROPY + MOTION
      // ======================================================

      entropy =
          double.tryParse(p[7]) ?? 0;

      motion =
          int.tryParse(p[8]) ?? 0;

      // ======================================================
      // POTASSIUM ESTIMATION
      // ======================================================

      estPotassium =
          3.5 +
              (liveHRV / 200) +
              (liveQRS / 2000);

      // ======================================================
      // ECG STREAM
      // ======================================================

      ecgData.removeAt(0);

      ecgData.add(
        ecg +
            (Random().nextDouble() * 0.02),
      );

      // ======================================================
      // LIVE POINCARE
      // ======================================================

      livePoints.add(
        Offset(sd1, sd2),
      );

      if (livePoints.length > 120) {
        livePoints.removeAt(0);
      }

      // ======================================================
      // BASELINE LEARNING
      // ======================================================

      baselineStart ??= DateTime.now();

      if (!baselineReady) {
        hrSum += liveHR;

        sampleCount++;

        baselinePoints.add(
          Offset(sd1, sd2),
        );

        if (baselinePoints.length > 120) {
          baselinePoints.removeAt(0);
        }

        // 120 minutes learning

        if (DateTime.now()
                .difference(
                  baselineStart!,
                )
                .inMinutes >=
            120) {
          baselineHR =
              hrSum / sampleCount;

          baselineReady = true;

          emergencyStatus =
              "Baseline Learning Complete";
        }
      }

      // ======================================================
      // AI ANALYSIS
      // ======================================================

      if (baselineReady &&
          aiInterpreter != null) {
        try {
          final input = [
            [
              liveHR - baselineHR,
              liveHRV,
              liveSpO2,
            ]
          ];

          final output = List.generate(
            1,
            (_) => List.filled(1, 0.0),
          );

          aiInterpreter!.run(
            input,
            output,
          );

          aiShift =
              liveHR -
                  (baselineHR +
                      output[0][0]);

          // ======================================================
          // CRITICAL EVENT DETECTION
          // ======================================================

          if (isCritical()) {
            emergencyStatus =
                "CRITICAL CARDIAC SHIFT DETECTED";
          } else {
            emergencyStatus = "";
          }
        } catch (e) {
          debugPrint(
            "AI ERROR: $e",
          );
        }
      }

      return true;
    } catch (e) {
      debugPrint(
        "MEDICAL ENGINE ERROR: $e",
      );

      return false;
    }
  }

  // ======================================================
  // CRITICAL DETECTION
  // ======================================================

  bool isCritical() {
    return
        aiShift.abs() > 30 ||
        liveSpO2 < 88 ||
        liveHR > 170 ||
        liveHR < 35 ||
        liveQRS > 180;
  }

  // ======================================================
  // RESET
  // ======================================================

  void reset() {
    liveHR = 0;

    liveHRV = 0;

    liveSpO2 = 0;

    liveQRS = 0;

    aiShift = 0;

    estPotassium = 4.0;

    sd1 = 0;

    sd2 = 0;

    entropy = 0;

    motion = 0;

    emergencyStatus = "";
  }

  // ======================================================
  // DISPOSE
  // ======================================================

  void dispose() {
    aiInterpreter?.close();
  }
}