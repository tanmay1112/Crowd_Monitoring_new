"""
Area Zone Scanner Module
AI-Driven Crowd Monitoring System

Accepts a user-defined area in m², converts it to a pixel window
using camera calibration, then slides that window across the full
frame to detect SAFE / DANGER zones in real time.

Integrates with the existing:
  - YOLODetector  (models/yolo_detector.py)
  - DensityCalculator (models/density_calculator.py)
  - AlertSystem   (utils/alert_system.py)
"""

import cv2
import numpy as np
from typing import List, Tuple, Dict
from dataclasses import dataclass, field


# ──────────────────────────────────────────────
# Data Structures
# ──────────────────────────────────────────────

@dataclass
class ZoneResult:
    """Result for a single sliding-window zone."""
    x: int
    y: int
    w: int
    h: int
    person_count: int
    density: float          # people / m²
    is_danger: bool
    level: str              # "safe" | "moderate" | "danger"


@dataclass
class ScanResult:
    """Aggregated result for a complete frame scan."""
    area_m2: float
    window_px: Tuple[int, int]          # (width, height) in pixels
    threshold_count: int                # max safe persons in this area
    total_persons: int
    danger_zones: List[ZoneResult] = field(default_factory=list)
    safe_zones:   List[ZoneResult] = field(default_factory=list)
    overall_status: str = "SAFE"        # "SAFE" | "DANGER"


# ──────────────────────────────────────────────
# Main Class
# ──────────────────────────────────────────────

class AreaZoneScanner:
    """
    Scans a camera frame for crowded sub-regions of a given physical area.

    Usage
    -----
    scanner = AreaZoneScanner(
        area_m2=25.0,
        pixels_per_metre=50,
        persons_per_m2_threshold=2.0
    )
    result = scanner.scan_frame(frame, person_boxes)
    annotated = scanner.draw(frame.copy(), result)
    """

    # Colour constants  (BGR)
    COLOUR_DANGER   = (0,   0,   220)
    COLOUR_MODERATE = (0, 140,   255)
    COLOUR_SAFE     = (0, 200,    70)
    COLOUR_TEXT_BG  = (20,  20,   20)

    def __init__(
        self,
        area_m2: float,
        pixels_per_metre: float = 50.0,
        persons_per_m2_threshold: float = 2.0,
        window_overlap: float = 0.5,
        show_safe_zones: bool = False,
        show_moderate_zones: bool = True,
    ):
        """
        Parameters
        ----------
        area_m2 : float
            Physical area to monitor (square metres).
        pixels_per_metre : float
            Calibration constant — how many pixels equal one metre in
            real-world distance.  Measure this for your specific camera
            by placing an object of known size in the frame.
        persons_per_m2_threshold : float
            Crowd density above which a zone is DANGER.
            WHO guideline: ~2 persons/m² is considered crowded.
        window_overlap : float
            Fraction of overlap between adjacent windows (0–<1).
            0.5 = 50 % overlap; higher = more granular but slower.
        show_safe_zones : bool
            Draw green rectangles for non-crowded zones.
        show_moderate_zones : bool
            Draw orange rectangles for zones near the threshold.
        """
        if area_m2 <= 0:
            raise ValueError("area_m2 must be positive")
        if not (0.0 <= window_overlap < 1.0):
            raise ValueError("window_overlap must be in [0, 1)")

        self.area_m2               = area_m2
        self.pixels_per_metre      = pixels_per_metre
        self.persons_per_m2_thresh = persons_per_m2_threshold
        self.window_overlap        = window_overlap
        self.show_safe_zones       = show_safe_zones
        self.show_moderate_zones   = show_moderate_zones

        # Derived values
        self._win_w, self._win_h = self._calc_window_px()
        self._threshold = self._calc_threshold()

        print(
            f"[AreaZoneScanner] area={area_m2} m²  |  "
            f"window={self._win_w}×{self._win_h} px  |  "
            f"danger threshold={self._threshold} persons"
        )

    # ── Public API ──────────────────────────────

    @property
    def window_size_px(self) -> Tuple[int, int]:
        """Returns (width, height) of the scanning window in pixels."""
        return self._win_w, self._win_h

    @property
    def danger_threshold(self) -> int:
        """Max number of persons before a zone is flagged DANGER."""
        return self._threshold

    def recalibrate(self, area_m2: float = None, pixels_per_metre: float = None,
                    persons_per_m2_threshold: float = None):
        """Update parameters at runtime without recreating the object."""
        if area_m2 is not None:
            self.area_m2 = area_m2
        if pixels_per_metre is not None:
            self.pixels_per_metre = pixels_per_metre
        if persons_per_m2_threshold is not None:
            self.persons_per_m2_thresh = persons_per_m2_threshold

        self._win_w, self._win_h = self._calc_window_px()
        self._threshold = self._calc_threshold()

    def scan_frame(
        self,
        frame: np.ndarray,
        person_boxes: List[Tuple[int, int, int, int]],
    ) -> ScanResult:
        """
        Slide the area window over the full frame and classify each zone.

        Parameters
        ----------
        frame : np.ndarray
            BGR image (from OpenCV).
        person_boxes : list of (x1, y1, x2, y2)
            Bounding boxes returned by YOLODetector.detect_people().

        Returns
        -------
        ScanResult
        """
        frame_h, frame_w = frame.shape[:2]
        centroids = self._get_centroids(person_boxes)
        step_x = max(1, int(self._win_w * (1 - self.window_overlap)))
        step_y = max(1, int(self._win_h * (1 - self.window_overlap)))

        danger_zones: List[ZoneResult] = []
        safe_zones:   List[ZoneResult] = []

        for y in range(0, frame_h - self._win_h + 1, step_y):
            for x in range(0, frame_w - self._win_w + 1, step_x):
                count = self._count_in_region(centroids, x, y, self._win_w, self._win_h)
                density = count / self.area_m2
                is_danger = count >= self._threshold
                level = self._level(count)

                zone = ZoneResult(
                    x=x, y=y, w=self._win_w, h=self._win_h,
                    person_count=count, density=density,
                    is_danger=is_danger, level=level,
                )

                if is_danger:
                    danger_zones.append(zone)
                else:
                    safe_zones.append(zone)

        overall = "DANGER" if danger_zones else "SAFE"

        return ScanResult(
            area_m2=self.area_m2,
            window_px=(self._win_w, self._win_h),
            threshold_count=self._threshold,
            total_persons=len(person_boxes),
            danger_zones=danger_zones,
            safe_zones=safe_zones,
            overall_status=overall,
        )

    def draw(self, frame: np.ndarray, result: ScanResult) -> np.ndarray:
        """
        Draw zone overlays and a HUD onto the frame.

        Parameters
        ----------
        frame : np.ndarray  (will be modified in-place)
        result : ScanResult from scan_frame()

        Returns
        -------
        Annotated frame (same object as input).
        """
        overlay = frame.copy()

        # ── Draw safe zones ──
        if self.show_safe_zones:
            for z in result.safe_zones:
                cv2.rectangle(overlay, (z.x, z.y),
                              (z.x + z.w, z.y + z.h), self.COLOUR_SAFE, -1)
                cv2.rectangle(frame, (z.x, z.y),
                              (z.x + z.w, z.y + z.h), self.COLOUR_SAFE, 1)

        # ── Draw moderate zones ──
        if self.show_moderate_zones:
            moderate = [z for z in result.safe_zones if z.level == "moderate"]
            for z in moderate:
                cv2.rectangle(overlay, (z.x, z.y),
                              (z.x + z.w, z.y + z.h), self.COLOUR_MODERATE, -1)
                cv2.rectangle(frame, (z.x, z.y),
                              (z.x + z.w, z.y + z.h), self.COLOUR_MODERATE, 2)
                label = f"~CROWDED ({z.person_count})"
                self._put_label(frame, label, z.x + 4, z.y + 20, self.COLOUR_MODERATE)

        # ── Draw danger zones ──
        for z in result.danger_zones:
            cv2.rectangle(overlay, (z.x, z.y),
                          (z.x + z.w, z.y + z.h), self.COLOUR_DANGER, -1)
            cv2.rectangle(frame, (z.x, z.y),
                          (z.x + z.w, z.y + z.h), self.COLOUR_DANGER, 2)
            label = f"DANGER  {z.person_count}p  {z.density:.1f}/m²"
            self._put_label(frame, label, z.x + 4, z.y + 22, self.COLOUR_DANGER)

        # Blend overlay
        cv2.addWeighted(overlay, 0.28, frame, 0.72, 0, frame)

        # ── HUD ──
        self._draw_hud(frame, result)

        return frame

    # ── Private helpers ─────────────────────────

    def _calc_window_px(self) -> Tuple[int, int]:
        """Convert m² → square pixel window."""
        side_m  = self.area_m2 ** 0.5
        side_px = max(10, int(side_m * self.pixels_per_metre))
        return side_px, side_px

    def _calc_threshold(self) -> int:
        """Max safe persons for the given area."""
        return max(1, int(self.area_m2 * self.persons_per_m2_thresh))

    @staticmethod
    def _get_centroids(boxes: List[Tuple[int, int, int, int]]) -> List[Tuple[int, int]]:
        return [((x1 + x2) // 2, (y1 + y2) // 2) for x1, y1, x2, y2 in boxes]

    @staticmethod
    def _count_in_region(
        centroids: List[Tuple[int, int]],
        rx: int, ry: int, rw: int, rh: int,
    ) -> int:
        return sum(
            1 for cx, cy in centroids
            if rx <= cx < rx + rw and ry <= cy < ry + rh
        )

    def _level(self, count: int) -> str:
        ratio = count / self._threshold
        if ratio >= 1.0:
            return "danger"
        if ratio >= 0.7:
            return "moderate"
        return "safe"

    @staticmethod
    def _put_label(frame, text, x, y, colour):
        font      = cv2.FONT_HERSHEY_SIMPLEX
        scale     = 0.52
        thickness = 1
        (tw, th), _ = cv2.getTextSize(text, font, scale, thickness)
        cv2.rectangle(frame, (x - 2, y - th - 3), (x + tw + 2, y + 3),
                      (10, 10, 10), -1)
        cv2.putText(frame, text, (x, y), font, scale, colour, thickness, cv2.LINE_AA)

    def _draw_hud(self, frame: np.ndarray, result: ScanResult):
        """Draw the top-left heads-up display."""
        h, w = frame.shape[:2]

        lines = [
            (f"  Area Input : {result.area_m2} m²",        (220, 220, 220)),
            (f"  Window     : {result.window_px[0]}×{result.window_px[1]} px",
                                                            (220, 220, 220)),
            (f"  Threshold  : {result.threshold_count} persons / zone",
                                                            (220, 220, 220)),
            (f"  Persons    : {result.total_persons}",      (220, 220, 220)),
            (f"  Danger Zones : {len(result.danger_zones)}",
             self.COLOUR_DANGER if result.danger_zones else (100, 220, 100)),
            (f"  ● STATUS : {result.overall_status}",
             self.COLOUR_DANGER if result.overall_status == "DANGER"
             else self.COLOUR_SAFE),
        ]

        box_h = len(lines) * 22 + 14
        box_w = 300
        cv2.rectangle(frame, (8, 8), (8 + box_w, 8 + box_h), (20, 20, 20), -1)
        cv2.rectangle(frame, (8, 8), (8 + box_w, 8 + box_h), (80, 80, 80),  1)

        for i, (text, colour) in enumerate(lines):
            cv2.putText(
                frame, text,
                (12, 28 + i * 22),
                cv2.FONT_HERSHEY_SIMPLEX, 0.52,
                colour, 1, cv2.LINE_AA,
            )
