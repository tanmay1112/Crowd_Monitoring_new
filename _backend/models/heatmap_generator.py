"""
Heatmap Generator Module
Creates blank heatmap canvas with floating-point intensity values
"""

import numpy as np
import cv2
from typing import Tuple, Optional, List


class HeatmapGenerator:
    def __init__(self, frame_width: int = 1920, frame_height: int = 1080, sigma: float = 30.0):
        """
        Initialize heatmap generator
        
        Args:
            frame_width: Width of the video frame/ROI
            frame_height: Height of the video frame/ROI
            sigma: Standard deviation for Gaussian spread (tunable parameter)
        """
        self.frame_width = frame_width
        self.frame_height = frame_height
        self.sigma = sigma
        self.heatmap_data = None
        
    def create_blank_heatmap(self) -> np.ndarray:
        """
        Create a blank heatmap canvas with the same resolution as the ROI/video frame.
        This will store floating-point intensity values (not colors yet).
        Initialize all values to zero.
        
        Returns:
            numpy array of shape (height, width) with float32 values initialized to 0
        """
        # Create blank heatmap canvas with same resolution as ROI/video frame
        total_pixels = self.frame_width * self.frame_height
        
        # Initialize floating-point intensity values (all zeros)
        self.heatmap_data = np.zeros(
            (self.frame_height, self.frame_width), 
            dtype=np.float32
        )
        
        return self.heatmap_data
    
    def add_gaussian_heat(self, x: int, y: int, intensity: float = 1.0):
        """
        Add a 2D Gaussian distribution centered at (x, y) onto the heatmap canvas.
        Each person contributes a smooth circular heat spread (not a single pixel).
        Uses sigma value that controls spread (tunable parameter).
        Ensures overlapping Gaussians accumulate (additive blending).
        
        Args:
            x: X coordinate of the person center
            y: Y coordinate of the person center
            intensity: Intensity value for this Gaussian (default 1.0)
        """
        if self.heatmap_data is None:
            self.create_blank_heatmap()
        
        # Create a grid around the point for efficient Gaussian calculation
        # Define the region to update (3 * sigma for 99.7% coverage)
        radius = int(3 * self.sigma)
        x_start = max(0, x - radius)
        x_end = min(self.frame_width, x + radius + 1)
        y_start = max(0, y - radius)
        y_end = min(self.frame_height, y + radius + 1)
        
        # Create coordinate grids for the region
        y_coords, x_coords = np.ogrid[y_start:y_end, x_start:x_end]
        
        # Calculate 2D Gaussian distribution
        # Formula: I * exp(-((x-x0)^2 + (y-y0)^2) / (2*sigma^2))
        gaussian = intensity * np.exp(
            -((x_coords - x) ** 2 + (y_coords - y) ** 2) / (2 * self.sigma ** 2)
        )
        
        # Additive blending: accumulate overlapping Gaussians
        self.heatmap_data[y_start:y_end, x_start:x_end] += gaussian
    
    def add_multiple_gaussians(self, person_points: List[Tuple[int, int]], intensity: float = 1.0):
        """
        Add multiple 2D Gaussian distributions for multiple detected person points.
        Ensures overlapping Gaussians accumulate (additive blending).
        
        Args:
            person_points: List of (x, y) coordinates for detected persons
            intensity: Intensity value for each Gaussian (default 1.0)
        """
        if self.heatmap_data is None:
            self.create_blank_heatmap()
        
        for x, y in person_points:
            self.add_gaussian_heat(x, y, intensity)
    
    def normalize_heatmap(self) -> np.ndarray:
        """
        Normalize heatmap values to range 0-255.
        This ensures consistent visualization across frames.
        Should be called after processing all people in the frame.
        
        Returns:
            numpy array of normalized values (0-255 range)
        """
        if self.heatmap_data is None:
            self.create_blank_heatmap()
        
        # Find min and max values
        min_val = np.min(self.heatmap_data)
        max_val = np.max(self.heatmap_data)
        
        # Avoid division by zero
        if max_val == min_val:
            # If all values are the same, set to 128 (middle of range)
            normalized = np.full_like(self.heatmap_data, 128, dtype=np.uint8)
        else:
            # Normalize to 0-255 range
            normalized = ((self.heatmap_data - min_val) / (max_val - min_val) * 255).astype(np.uint8)
        
        # Update the heatmap data with normalized values
        self.heatmap_data = normalized.astype(np.float32)
        
        return self.heatmap_data
    
    def apply_thermal_colormap(self) -> np.ndarray:
        """
        Convert the normalized grayscale heatmap into a thermal color image using a colormap.
        Low values → blue, medium → green/yellow, high values → orange/red.
        Uses OpenCV COLORMAP_JET for thermal palette.
        
        Returns:
            numpy array of shape (height, width, 3) with RGB thermal colors
        """
        if self.heatmap_data is None:
            self.create_blank_heatmap()
        
        # Ensure data is in uint8 format for colormap
        if self.heatmap_data.dtype != np.uint8:
            self.normalize_heatmap()
        
        # Convert to uint8 if needed
        heatmap_uint8 = self.heatmap_data.astype(np.uint8)
        
        # Apply OpenCV COLORMAP_JET thermal colormap
        # COLORMAP_JET: Blue → Cyan → Green → Yellow → Orange → Red
        thermal_heatmap = cv2.applyColorMap(heatmap_uint8, cv2.COLORMAP_JET)
        
        return thermal_heatmap
    
    def apply_roi_mask(self, roi_mask: np.ndarray, thermal_heatmap: np.ndarray = None) -> np.ndarray:
        """
        Apply the ROI mask to the heatmap so that only selected grid region is visible.
        Everything outside ROI is black/transparent.
        
        Args:
            roi_mask: Binary mask where 1 = selected region, 0 = outside ROI
            thermal_heatmap: Optional thermal heatmap to mask (if None, uses current data)
        
        Returns:
            numpy array with masked heatmap (black outside ROI)
        """
        if self.heatmap_data is None:
            self.create_blank_heatmap()
        
        # If no thermal heatmap provided, generate it
        if thermal_heatmap is None:
            thermal_heatmap = self.apply_thermal_colormap()
        
        # Ensure ROI mask matches heatmap dimensions
        if roi_mask.shape[:2] != thermal_heatmap.shape[:2]:
            # Resize mask to match heatmap dimensions
            roi_mask = cv2.resize(roi_mask, (thermal_heatmap.shape[1], thermal_heatmap.shape[0]))
        
        # Convert mask to 3 channels if needed
        if roi_mask.ndim == 2:
            roi_mask = cv2.merge([roi_mask, roi_mask, roi_mask])
        
        # Apply mask: multiply thermal heatmap by mask (black outside ROI)
        masked_heatmap = cv2.multiply(thermal_heatmap, roi_mask)
        
        return masked_heatmap
    
    def get_heatmap_data(self) -> Optional[np.ndarray]:
        """
        Get the current heatmap data
        
        Returns:
            numpy array of heatmap intensity values or None if not initialized
        """
        return self.heatmap_data
    
    def reset_heatmap(self):
        """Reset heatmap to all zeros"""
        if self.heatmap_data is not None:
            self.heatmap_data.fill(0.0)
    
    def update_sigma(self, new_sigma: float):
        """
        Update the sigma value for Gaussian spread
        
        Args:
            new_sigma: New sigma value (tunable parameter)
        """
        self.sigma = new_sigma
    
    def update_frame_dimensions(self, width: int, height: int):
        """
        Update frame dimensions and recreate heatmap
        
        Args:
            width: New frame width
            height: New frame height
        """
        self.frame_width = width
        self.frame_height = height
        self.create_blank_heatmap()
