// ======================================================
// GUARDIAN INTERFACE - FINAL CLEAN STABLE VERSION
// ======================================================

import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:flutter_blue_plus/flutter_blue_plus.dart';

// ======================================================
// MAIN INTERFACE
// ======================================================

class GuardianInterface extends StatelessWidget {
  final int pageIndex;

  final Function(int) onPageChanged;

  // ======================================================
  // BLE
  // ======================================================

  final String deviceStatus;

  final bool isConnected;

  final dynamic bleService;

  // ======================================================
  // MEDICAL DATA
  // ======================================================

  final double liveHR;
  final double liveHRV;
  final double liveSpO2;
  final double liveQRS;
  final double aiShift;
  final double estPotassium;

  // ======================================================
  // BASELINE
  // ======================================================

  final bool baselineReady;

  final int sampleCount;

  // ======================================================
  // EMERGENCY
  // ======================================================

  final String emergencyNumber;

  final String emergencyStatus;

  final Function(String) onEmergencyChanged;

  final VoidCallback onTestSOS;

  // ======================================================
  // ECG + POINCARE
  // ======================================================

  final List<double> ecgData;

  final List<Offset> livePoints;

  final List<Offset> baselinePoints;

  const GuardianInterface({
    super.key,
    required this.pageIndex,
    required this.onPageChanged,
    required this.deviceStatus,
    required this.isConnected,
    required this.bleService,
    required this.liveHR,
    required this.liveHRV,
    required this.liveSpO2,
    required this.liveQRS,
    required this.aiShift,
    required this.estPotassium,
    required this.baselineReady,
    required this.sampleCount,
    required this.emergencyNumber,
    required this.emergencyStatus,
    required this.onEmergencyChanged,
    required this.onTestSOS,
    required this.ecgData,
    required this.livePoints,
    required this.baselinePoints,
  });

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Stack(
        children: [
          // ======================================================
          // BACKGROUND IMAGE
          // ======================================================

          Container(
            decoration: const BoxDecoration(
              image: DecorationImage(
                image: AssetImage(
                  "assets/images/background.png",
                ),
                fit: BoxFit.cover,
              ),
            ),
          ),

          // ======================================================
          // DARK OVERLAY
          // ======================================================

          BackdropFilter(
            filter: ImageFilter.blur(
              sigmaX: 6,
              sigmaY: 6,
            ),
            child: Container(
              color: Colors.black.withOpacity(0.70),
            ),
          ),

          // ======================================================
          // MAIN CONTENT
          // ======================================================

          SafeArea(
            child: IndexedStack(
              index: pageIndex,
              children: [
                buildDashboard(),
                buildVisualizer(),
                buildHistory(),
                buildEmergency(),
              ],
            ),
          ),

          // ======================================================
          // EMERGENCY ALERT
          // ======================================================

          if (emergencyStatus.isNotEmpty)
            Positioned(
              top: 10,
              left: 10,
              right: 10,
              child: Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Colors.red.withOpacity(0.90),
                  borderRadius:
                      BorderRadius.circular(12),
                ),
                child: Row(
                  children: [
                    const Icon(
                      Icons.warning,
                      color: Colors.white,
                    ),

                    const SizedBox(width: 10),

                    Expanded(
                      child: Text(
                        emergencyStatus,
                        style: const TextStyle(
                          color: Colors.white,
                          fontWeight:
                              FontWeight.bold,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),

      // ======================================================
      // NAVIGATION
      // ======================================================

      bottomNavigationBar: BottomNavigationBar(
        currentIndex: pageIndex,
        onTap: onPageChanged,
        type: BottomNavigationBarType.fixed,
        backgroundColor: Colors.black,
        selectedItemColor: Colors.redAccent,
        unselectedItemColor: Colors.white70,
        items: const [
          BottomNavigationBarItem(
            icon: Icon(Icons.analytics),
            label: "Vitals",
          ),

          BottomNavigationBarItem(
            icon: Icon(Icons.favorite),
            label: "Poincaré",
          ),

          BottomNavigationBarItem(
            icon: Icon(Icons.folder),
            label: "History",
          ),

          BottomNavigationBarItem(
            icon: Icon(Icons.emergency),
            label: "SOS",
          ),
        ],
      ),
    );
  }

  // ======================================================
  // DASHBOARD
  // ======================================================

  Widget buildDashboard() {
    return Padding(
      padding: const EdgeInsets.all(12),
      child: Column(
        children: [
          // ======================================================
          // BLE CONTROL PANEL
          // ======================================================

          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Colors.white10,
              borderRadius:
                  BorderRadius.circular(12),
            ),
            child: Row(
              children: [
                Icon(
                  isConnected
                      ? Icons.bluetooth_connected
                      : Icons.bluetooth_disabled,
                  color: isConnected
                      ? Colors.green
                      : Colors.red,
                ),

                const SizedBox(width: 10),

                Expanded(
                  child: Text(
                    deviceStatus,
                    style: const TextStyle(
                      color: Colors.white,
                      fontWeight:
                          FontWeight.bold,
                    ),
                  ),
                ),

                ElevatedButton(
                  onPressed: () async {
                    try {
                      await FlutterBluePlus
                          .turnOn();

                      await Future.delayed(
                        const Duration(
                          seconds: 1,
                        ),
                      );

                      await bleService
                          .startScan();
                    } catch (e) {
                      debugPrint(
                        "BLE ERROR: $e",
                      );
                    }
                  },
                  style:
                      ElevatedButton.styleFrom(
                    backgroundColor:
                        Colors.blue,
                  ),
                  child: const Text(
                    "CONNECT",
                  ),
                ),
              ],
            ),
          ),

          const SizedBox(height: 10),

          // ======================================================
          // METRICS GRID
          // ======================================================

          Expanded(
            child: GridView.count(
              crossAxisCount: 2,
              childAspectRatio: 1.1,
              mainAxisSpacing: 8,
              crossAxisSpacing: 8,
              children: [
                metricCard(
                  "Heart Rate",
                  "${liveHR.toStringAsFixed(1)} BPM",
                  Icons.favorite,
                  Colors.redAccent,
                ),

                metricCard(
                  "SpO2",
                  "${liveSpO2.toStringAsFixed(1)} %",
                  Icons.bloodtype,
                  Colors.blueAccent,
                ),

                metricCard(
                  "HRV",
                  "${liveHRV.toStringAsFixed(1)} ms",
                  Icons.monitor_heart,
                  Colors.greenAccent,
                ),

                metricCard(
                  "QRS",
                  "${liveQRS.toStringAsFixed(1)} ms",
                  Icons.show_chart,
                  Colors.orangeAccent,
                ),

                metricCard(
                  "AI Shift",
                  aiShift.toStringAsFixed(2),
                  Icons.psychology,
                  Colors.purpleAccent,
                ),

                metricCard(
                  "Potassium",
                  estPotassium
                      .toStringAsFixed(2),
                  Icons.science,
                  Colors.yellowAccent,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  // ======================================================
  // VISUALIZER
  // ======================================================

  Widget buildVisualizer() {
    return Padding(
      padding: const EdgeInsets.all(10),
      child: Column(
        children: [
          const Text(
            "LIVE POINCARÉ MAP",
            style: TextStyle(
              fontSize: 18,
              fontWeight:
                  FontWeight.bold,
              color: Colors.white,
            ),
          ),

          const SizedBox(height: 10),

          Expanded(
            flex: 2,
            child: Container(
              width: double.infinity,
              decoration: BoxDecoration(
                color: Colors.black45,
                borderRadius:
                    BorderRadius.circular(
                  20,
                ),
              ),
              child: CustomPaint(
                painter: PoincarePainter(
                  livePoints,
                  baselinePoints,
                ),
              ),
            ),
          ),

          const SizedBox(height: 15),

          const Text(
            "LIVE ECG",
            style: TextStyle(
              fontSize: 18,
              fontWeight:
                  FontWeight.bold,
              color: Colors.white,
            ),
          ),

          const SizedBox(height: 10),

          Expanded(
            child: Container(
              width: double.infinity,
              decoration: BoxDecoration(
                color: Colors.black45,
                borderRadius:
                    BorderRadius.circular(
                  20,
                ),
              ),
              child: CustomPaint(
                painter: EcgPainter(
                  ecgData,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  // ======================================================
  // HISTORY
  // ======================================================

  Widget buildHistory() {
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        const Text(
          "BASELINE STATUS",
          style: TextStyle(
            fontSize: 22,
            fontWeight:
                FontWeight.bold,
            color: Colors.white,
          ),
        ),

        const SizedBox(height: 20),

        Card(
          color: Colors.white10,
          child: ListTile(
            leading: const Icon(
              Icons.memory,
              color: Colors.cyan,
            ),
            title: const Text(
              "AI Baseline Learning",
            ),
            subtitle: Text(
              baselineReady
                  ? "READY & SAVED"
                  : "Recording... ($sampleCount samples)",
            ),
          ),
        ),

        const SizedBox(height: 10),

        Card(
          color: Colors.white10,
          child: const ListTile(
            leading: Icon(
              Icons.folder_zip,
              color: Colors.orange,
            ),
            title: Text("CSV History"),
            subtitle: Text(
              "Last 30 Minutes Available",
            ),
          ),
        ),

        const SizedBox(height: 10),

        Card(
          color: Colors.white10,
          child: const ListTile(
            leading: Icon(
              Icons.history,
              color: Colors.green,
            ),
            title: Text(
              "Latest Analysis",
            ),
            subtitle: Text(
              "Medical Engine Stable",
            ),
          ),
        ),
      ],
    );
  }

  // ======================================================
  // EMERGENCY PAGE
  // ======================================================

  Widget buildEmergency() {
    return Padding(
      padding: const EdgeInsets.all(30),
      child: Column(
        children: [
          const Icon(
            Icons.emergency,
            size: 90,
            color: Colors.red,
          ),

          const SizedBox(height: 10),

          const Text(
            "EMERGENCY CONTROL CENTER",
            style: TextStyle(
              fontSize: 18,
              fontWeight:
                  FontWeight.bold,
              color: Colors.white,
            ),
          ),

          const SizedBox(height: 20),

          TextField(
            decoration: const InputDecoration(
              labelText:
                  "SOS Auto-Call Number",
              border:
                  OutlineInputBorder(),
            ),
            keyboardType:
                TextInputType.phone,
            onChanged:
                onEmergencyChanged,
          ),

          const SizedBox(height: 20),

          Card(
            color:
                Colors.red.withOpacity(
              0.2,
            ),
            child: const Padding(
              padding:
                  EdgeInsets.all(16),
              child: Text(
                "AUTO MODE: Guardian AI automatically triggers emergency calls when a critical anomaly is detected.",
                textAlign:
                    TextAlign.center,
              ),
            ),
          ),

          const SizedBox(height: 20),

          Card(
            color: Colors.black45,
            child: Padding(
              padding:
                  const EdgeInsets.all(
                12,
              ),
              child: Text(
                emergencyStatus.isEmpty
                    ? "System Normal"
                    : emergencyStatus,
                style: TextStyle(
                  color:
                      emergencyStatus
                              .isEmpty
                          ? Colors.green
                          : Colors.red,
                  fontWeight:
                      FontWeight.bold,
                ),
              ),
            ),
          ),

          const Spacer(),

          ElevatedButton(
            style:
                ElevatedButton.styleFrom(
              backgroundColor:
                  Colors.red,
              padding:
                  const EdgeInsets.symmetric(
                horizontal: 40,
                vertical: 16,
              ),
            ),
            onPressed: onTestSOS,
            child: const Text(
              "TEST SOS CALL",
            ),
          ),
        ],
      ),
    );
  }

  // ======================================================
  // METRIC CARD
  // ======================================================

  Widget metricCard(
    String title,
    String value,
    IconData icon,
    Color color,
  ) {
    return Card(
      color: Colors.white10,
      shape: RoundedRectangleBorder(
        borderRadius:
            BorderRadius.circular(
          18,
        ),
      ),
      child: Padding(
        padding:
            const EdgeInsets.all(12),
        child: Column(
          mainAxisAlignment:
              MainAxisAlignment.center,
          children: [
            Icon(
              icon,
              color: color,
              size: 28,
            ),

            const SizedBox(height: 8),

            Text(
              title,
              textAlign:
                  TextAlign.center,
              style: const TextStyle(
                fontSize: 12,
                color:
                    Colors.white70,
              ),
            ),

            const SizedBox(height: 6),

            Text(
              value,
              style: const TextStyle(
                fontSize: 18,
                fontWeight:
                    FontWeight.bold,
                color: Colors.white,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// ======================================================
// ECG PAINTER
// ======================================================

class EcgPainter extends CustomPainter {
  final List<double> data;

  EcgPainter(this.data);

  @override
  void paint(
    Canvas canvas,
    Size size,
  ) {
    if (data.isEmpty) return;

    final paint = Paint()
      ..color = Colors.greenAccent
      ..strokeWidth = 2
      ..style = PaintingStyle.stroke;

    final path = Path();

    for (int i = 0; i < data.length; i++) {
      double x =
          (size.width / data.length) *
              i;

      double y =
          (size.height / 2) -
              (data[i] * 40);

      if (i == 0) {
        path.moveTo(x, y);
      } else {
        path.lineTo(x, y);
      }
    }

    canvas.drawPath(path, paint);
  }

  @override
  bool shouldRepaint(
    covariant CustomPainter
        oldDelegate,
  ) {
    return true;
  }
}

// ======================================================
// POINCARE PAINTER
// ======================================================

class PoincarePainter
    extends CustomPainter {
  final List<Offset> live;

  final List<Offset> baseline;

  PoincarePainter(
    this.live,
    this.baseline,
  );

  @override
  void paint(
    Canvas canvas,
    Size size,
  ) {
    final baselinePaint = Paint()
      ..color =
          Colors.blue.withOpacity(
        0.45,
      )
      ..strokeWidth = 5;

    final livePaint = Paint()
      ..color = Colors.redAccent
      ..strokeWidth = 6;

    final axis = Paint()
      ..color = Colors.white24
      ..strokeWidth = 1;

    // AXIS

    canvas.drawLine(
      Offset(0, size.height / 2),
      Offset(
        size.width,
        size.height / 2,
      ),
      axis,
    );

    canvas.drawLine(
      Offset(size.width / 2, 0),
      Offset(
        size.width / 2,
        size.height,
      ),
      axis,
    );

    // BASELINE

    if (baseline.isNotEmpty) {
      canvas.drawPoints(
        PointMode.points,
        baseline
            .map(
              (e) => Offset(
                e.dx * 2,
                size.height -
                    (e.dy * 2),
              ),
            )
            .toList(),
        baselinePaint,
      );
    }

    // LIVE

    if (live.isNotEmpty) {
      canvas.drawPoints(
        PointMode.points,
        live
            .map(
              (e) => Offset(
                e.dx * 2,
                size.height -
                    (e.dy * 2),
              ),
            )
            .toList(),
        livePaint,
      );
    }
  }

  @override
  bool shouldRepaint(
    covariant CustomPainter
        oldDelegate,
  ) {
    return true;
  }
}