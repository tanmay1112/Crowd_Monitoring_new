"""
run_area_monitor.py
───────────────────
Live Area-Based Crowd Zone Monitor
AI-Driven Crowd Monitoring System

Plugs the new AreaZoneScanner into the existing YOLODetector pipeline.

Usage
-----
  python run_area_monitor.py                     # webcam, prompt for area
  python run_area_monitor.py --area 20           # 20 m², webcam
  python run_area_monitor.py --area 20 --src video.mp4
  python run_area_monitor.py --area 20 --ppm 60  # custom pixels-per-metre

Controls (while window is open)
--------------------------------
  Q / ESC  → quit
  S        → toggle safe-zone overlay
  M        → toggle moderate-zone overlay
  +  /  -  → increase / decrease area by 1 m²
  R        → enter new area value via console
"""

import argparse
import sys
import cv2
import numpy as np
from pathlib import Path

# ── path setup so we can import existing project modules ──
project_root = Path(__file__).parent
sys.path.append(str(project_root))

from models.yolo_detector    import YOLODetector
from models.area_zone_scanner import AreaZoneScanner


# ─────────────────────────────────────────────────────────
# Argument Parsing
# ─────────────────────────────────────────────────────────

def parse_args():
    p = argparse.ArgumentParser(description="Area-Based Crowd Zone Monitor")
    p.add_argument("--area",  type=float, default=None,
                   help="Monitoring area in m² (prompted if omitted)")
    p.add_argument("--src",   type=str,   default="0",
                   help="Video source: 0 for webcam, or path to video file")
    p.add_argument("--ppm",   type=float, default=50.0,
                   help="Pixels per metre calibration (default: 50)")
    p.add_argument("--thresh",type=float, default=2.0,
                   help="Danger threshold in persons/m² (default: 1.0)")
    p.add_argument("--conf",  type=float, default=0.45,
                   help="YOLO confidence threshold (default: 0.45)")
    p.add_argument("--overlap",type=float,default=0.5,
                   help="Window scan overlap 0–1 (default: 0.5)")
    p.add_argument("--no-display", action="store_true",
                   help="Run headless (no cv2.imshow)")
    return p.parse_args()


# ─────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────

def ask_area() -> float:
    while True:
        try:
            val = float(input("\n📐 Enter monitoring area size in m²: ").strip())
            if val <= 0:
                raise ValueError
            return val
        except ValueError:
            print("  ⚠  Please enter a positive number.")


def open_capture(src_str: str) -> cv2.VideoCapture:
    src = int(src_str) if src_str.isdigit() else src_str
    cap = cv2.VideoCapture(src)
    if not cap.isOpened():
        print(f"❌  Cannot open source: {src_str}")
        sys.exit(1)
    return cap


def print_banner(area, scanner, src):
    win_w, win_h = scanner.window_size_px
    print("\n" + "═" * 65)
    print("  🚨  AI CROWD MONITOR  ─  Area Zone Scanner")
    print("═" * 65)
    print(f"  Source          : {src}")
    print(f"  Monitor area    : {area} m²")
    print(f"  Window size     : {win_w} × {win_h} px")
    print(f"  Danger threshold: {scanner.danger_threshold} persons")
    print("─" * 65)
    print("  Controls: Q/ESC=quit  S=safe overlay  M=moderate overlay")
    print("            +/-=adjust area  R=retype area")
    print("═" * 65 + "\n")


# ─────────────────────────────────────────────────────────
# Main Loop
# ─────────────────────────────────────────────────────────

def main():
    args = parse_args()

    # ── Area input ──────────────────────────────────────
    area_m2 = args.area if args.area else ask_area()

    # ── Model setup ─────────────────────────────────────
    print("\n⏳  Loading YOLOv8 model …")
    detector = YOLODetector(model_name="yolov8n.pt", conf_threshold=args.conf)

    scanner = AreaZoneScanner(
        area_m2              = area_m2,
        pixels_per_metre     = args.ppm,
        persons_per_m2_threshold = args.thresh,
        window_overlap       = args.overlap,
        show_safe_zones      = False,
        show_moderate_zones  = True,
    )

    cap = open_capture(args.src)
    print_banner(area_m2, scanner, args.src)

    frame_num   = 0
    danger_count = 0

    while True:
        ret, frame = cap.read()
        if not ret:
            # loop video or break on webcam end
            if args.src.isdigit():
                break
            cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
            continue

        # ── 1. Detect people ────────────────────────────
        count, boxes, annotated = detector.detect_people(frame)

        # ── 2. Scan for crowded zones ────────────────────
        result = scanner.scan_frame(frame, boxes)

        # ── 3. Annotate ──────────────────────────────────
        display_frame = scanner.draw(annotated, result)

        # ── 4. Console summary every 30 frames ──────────
        if frame_num % 30 == 0:
            status_icon = "🔴" if result.overall_status == "DANGER" else "🟢"
            print(
                f"  Frame {frame_num:05d} | "
                f"Persons: {result.total_persons:3d} | "
                f"Danger zones: {len(result.danger_zones):2d} | "
                f"{status_icon} {result.overall_status}"
            )

        if result.overall_status == "DANGER":
            danger_count += 1

        # ── 5. Display ───────────────────────────────────
        if not args.no_display:
            cv2.imshow("Area Zone Monitor  [Q=quit]", display_frame)
            key = cv2.waitKey(1) & 0xFF

            if key in (ord('q'), 27):           # Q or ESC
                break
            elif key == ord('s'):
                scanner.show_safe_zones = not scanner.show_safe_zones
                print(f"  Safe zone overlay: {scanner.show_safe_zones}")
            elif key == ord('m'):
                scanner.show_moderate_zones = not scanner.show_moderate_zones
                print(f"  Moderate zone overlay: {scanner.show_moderate_zones}")
            elif key == ord('+') or key == ord('='):
                area_m2 += 1
                scanner.recalibrate(area_m2=area_m2)
                print(f"  Area → {area_m2} m²  |  threshold → {scanner.danger_threshold} persons")
            elif key == ord('-'):
                area_m2 = max(1, area_m2 - 1)
                scanner.recalibrate(area_m2=area_m2)
                print(f"  Area → {area_m2} m²  |  threshold → {scanner.danger_threshold} persons")
            elif key == ord('r'):
                cv2.destroyAllWindows()
                area_m2 = ask_area()
                scanner.recalibrate(area_m2=area_m2)
                print(f"  Area → {area_m2} m²  |  threshold → {scanner.danger_threshold} persons")

        frame_num += 1

    # ── Cleanup ─────────────────────────────────────────
    cap.release()
    cv2.destroyAllWindows()

    print("\n" + "═" * 65)
    print("  Session Summary")
    print("─" * 65)
    print(f"  Frames processed : {frame_num}")
    print(f"  Danger frames    : {danger_count}  "
          f"({100*danger_count/max(1,frame_num):.1f}%)")
    print("═" * 65 + "\n")


if __name__ == "__main__":
    main()
