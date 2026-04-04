"""
Density Calculator Module
Calculates crowd density based on people count and area
"""

import numpy as np
from typing import List


class DensityCalculator:
    def __init__(self, frame_width: int, frame_height: int, roi_factor: float = 1.0):
        """
        Initialize density calculator

        Args:
            frame_width: Width of video frame
            frame_height: Height of video frame
            roi_factor: Region of Interest factor (1.0 = full frame)
        """
        self.frame_width = frame_width
        self.frame_height = frame_height
        self.roi_factor = roi_factor

        # Calculate area in square meters (assuming 1 pixel = 1cm)
        # Adjust this based on your camera setup
        self.area_sq_meters = (frame_width * frame_height * roi_factor) / 10000

        # Define density levels (people per sq meter)
        self.density_thresholds = {
            "low": 0.5,  # < 0.5 people/m²
            "moderate": 1.5,  # 0.5-1.5 people/m²
            "high": 2.5,  # 1.5-2.5 people/m²
            "critical": 3.5,  # 2.5-3.5 people/m²
            "danger": 4.0,  # > 4.0 people/m² (stampede risk)
        }

    def calculate_density(self, people_count: int) -> float:
        """
        Calculate crowd density

        Args:
            people_count: Number of people detected

        Returns:
            density: People per square meter
        """
        if self.area_sq_meters == 0:
            return 0.0

        density = people_count / self.area_sq_meters
        return density

    def get_density_level(self, density: float) -> str:
        """
        Categorize density into risk levels

        Args:
            density: Crowd density value

        Returns:
            level: Risk level (low, moderate, high, critical, danger)
        """
        if density < self.density_thresholds["low"]:
            return "low"
        elif density < self.density_thresholds["moderate"]:
            return "moderate"
        elif density < self.density_thresholds["high"]:
            return "high"
        elif density < self.density_thresholds["critical"]:
            return "critical"
        else:
            return "danger"

    def calculate_density_series(self, crowd_counts: List[int]) -> List[float]:
        """
        Calculate density for a series of crowd counts

        Args:
            crowd_counts: List of people counts

        Returns:
            densities: List of density values
        """
        densities = [self.calculate_density(count) for count in crowd_counts]
        return densities

    def get_statistics(self, crowd_counts: List[int]) -> dict:
        """
        Calculate statistical measures of crowd density

        Args:
            crowd_counts: List of people counts

        Returns:
            stats: Dictionary with density statistics
        """
        densities = self.calculate_density_series(crowd_counts)

        stats = {
            "mean_density": np.mean(densities),
            "max_density": np.max(densities),
            "min_density": np.min(densities),
            "std_density": np.std(densities),
            "current_level": (
                self.get_density_level(densities[-1]) if densities else "low"
            ),
            "max_level": (
                self.get_density_level(np.max(densities)) if densities else "low"
            ),
            "danger_frames": sum(
                1 for d in densities if d > self.density_thresholds["danger"]
            ),
        }

        return stats
