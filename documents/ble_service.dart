// ======================================================
// GUARDIAN AI
// FINAL STABLE BLE SERVICE
// ESP32 + FLUTTER FULL FIX
// ======================================================

import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_blue_plus/flutter_blue_plus.dart';

class BLEService {

  // ======================================================
  // UUIDS
  // ======================================================

  static const String serviceUUID =
      "4fafc201-1fb5-459e-8fcc-c5c9c331914b";

  static const String characteristicUUID =
      "beb5483e-36e1-4688-b7f5-ea07361b26a8";

  // ======================================================
  // DEVICE
  // ======================================================

  BluetoothDevice? targetDevice;
  BluetoothCharacteristic? notifyCharacteristic;

  // ======================================================
  // STATES
  // ======================================================

  bool isConnected = false;
  bool scanning = false;
  bool connecting = false;
  bool reconnecting = false;
  bool disposed = false;

  String deviceStatus = "Disconnected";

  // ======================================================
  // STREAMS
  // ======================================================

  StreamSubscription<List<ScanResult>>? scanSub;
  StreamSubscription<BluetoothConnectionState>? connSub;
  StreamSubscription<List<int>>? notifySub;
  StreamSubscription<BluetoothAdapterState>? adapterSub;

  // ======================================================
  // CALLBACK
  // ======================================================

  Function(String packet)? onPacketReceived;

  // ======================================================
  // BUFFER
  // ======================================================

  String packetBuffer = "";
  DateTime lastPacket = DateTime.now();
  Timer? watchdog;

  // ======================================================
  // INIT
  // ======================================================

  Future<void> initializeBLE() async {

    debugPrint("INITIALIZING BLE...");

    adapterSub = FlutterBluePlus.adapterState.listen((state) {

      debugPrint("BLE STATE: $state");

      if (state == BluetoothAdapterState.on) {
        startScan();
      } else {
        isConnected = false;
        deviceStatus = "Bluetooth OFF";
      }
    });

    startWatchdog();
  }

  // ======================================================
  // SCAN
  // ======================================================

  Future<void> startScan() async {

    if (disposed) return;
    if (scanning || connecting || isConnected) return;

    scanning = true;
    deviceStatus = "Scanning...";

    try {

      await FlutterBluePlus.stopScan();
      await scanSub?.cancel();

      scanSub = FlutterBluePlus.scanResults.listen((results) async {

        for (final r in results) {

          final name = r.device.platformName;

          if (name.contains("ESP32_GUARDIAN")) {

            targetDevice = r.device;

            scanning = false;

            await FlutterBluePlus.stopScan();
            await connect();
            return;
          }
        }
      });

      await FlutterBluePlus.startScan(
        withServices: [Guid(serviceUUID)],
        timeout: const Duration(seconds: 15),
      );

    } catch (e) {

      scanning = false;

      Future.delayed(const Duration(seconds: 3), () {
        if (!disposed) startScan();
      });
    }
  }

  // ======================================================
  // CONNECT
  // ======================================================

  Future<void> connect() async {

    if (disposed || targetDevice == null) return;
    if (connecting || isConnected) return;

    connecting = true;
    deviceStatus = "Connecting...";

    try {

      await notifySub?.cancel();
      await connSub?.cancel();

      try {
        await targetDevice!.disconnect();
      } catch (_) {}

      await Future.delayed(const Duration(milliseconds: 800));

      await targetDevice!.connect(
        timeout: const Duration(seconds: 20),
        autoConnect: false,
      );

      connSub = targetDevice!.connectionState.listen((state) {
        if (state == BluetoothConnectionState.disconnected) {
          reconnect();
        }
      });

      final services = await targetDevice!.discoverServices();

      for (final s in services) {
        if (s.uuid.toString().toLowerCase() == serviceUUID.toLowerCase()) {

          for (final c in s.characteristics) {

            if (c.uuid.toString().toLowerCase() ==
                characteristicUUID.toLowerCase()) {

              notifyCharacteristic = c;
            }
          }
        }
      }

      if (notifyCharacteristic == null) {
        throw Exception("CHARACTERISTIC NOT FOUND");
      }

      // IMPORTANT FIX: wait before notify
      await notifyCharacteristic!.setNotifyValue(true);
      await Future.delayed(const Duration(milliseconds: 200));

      // ======================================================
      // FIXED STREAM (THIS WAS YOUR MAIN BUG)
      // ======================================================

      notifySub = notifyCharacteristic!.value.listen((data) {

        if (disposed || data.isEmpty) return;

        lastPacket = DateTime.now();

        try {

          final text = utf8.decode(data);

          packetBuffer += text;

          while (packetBuffer.contains('\n')) {

            final idx = packetBuffer.indexOf('\n');

            final packet = packetBuffer.substring(0, idx);

            packetBuffer = packetBuffer.substring(idx + 1);

            final clean = packet.trim();

            if (clean.isNotEmpty) {
              onPacketReceived?.call(clean);
            }
          }

        } catch (e) {
          debugPrint("PARSE ERROR: $e");
        }
      });

      isConnected = true;
      connecting = false;
      deviceStatus = "Connected";

    } catch (e) {

      connecting = false;
      isConnected = false;
      reconnect();
    }
  }

  // ======================================================
  // RECONNECT
  // ======================================================

  Future<void> reconnect() async {

    if (reconnecting || disposed) return;

    reconnecting = true;
    isConnected = false;
    scanning = false;
    deviceStatus = "Reconnecting...";

    try {

      await notifySub?.cancel();
      await connSub?.cancel();

      try {
        await targetDevice?.disconnect();
      } catch (_) {}

      await Future.delayed(const Duration(seconds: 3));

      reconnecting = false;
      startScan();

    } catch (_) {

      reconnecting = false;
    }
  }

  // ======================================================
  // WATCHDOG
  // ======================================================

  void startWatchdog() {

    watchdog = Timer.periodic(const Duration(seconds: 5), (_) {

      if (!isConnected) return;

      final timeout =
          DateTime.now().difference(lastPacket).inSeconds > 10;

      if (timeout) reconnect();
    });
  }

  // ======================================================
  // DISPOSE
  // ======================================================

  void dispose() {

    disposed = true;

    watchdog?.cancel();
    scanSub?.cancel();
    connSub?.cancel();
    notifySub?.cancel();
    adapterSub?.cancel();

    try {
      targetDevice?.disconnect();
    } catch (_) {}
  }
}