import React, { useEffect, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface HeatmapProps {
  cameraIndex: number;
  cameraLabel: string;
  density: number;
  maxDensity: number;
  safeDensityThreshold?: number;
  warningDensityThreshold?: number;
  dangerDensityThreshold?: number;
  frameWidth?: number;
  frameHeight?: number;
  heatmapData?: Float32Array;
  roiMask?: Float32Array;
}

export const HeatmapVisualization: React.FC<HeatmapProps> = ({
  cameraIndex,
  cameraLabel,
  density,
  maxDensity,
  safeDensityThreshold = 4,
  warningDensityThreshold = 8,
  dangerDensityThreshold = 12,
  frameWidth = 1920,
  frameHeight = 1080,
  heatmapData,
  roiMask,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const heatmapIntensityRef = useRef<Float32Array | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Create blank heatmap canvas with same resolution as ROI/video frame
    canvas.width = frameWidth;
    canvas.height = frameHeight;

    // Clear canvas with black background
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // If heatmap data is provided, render it
    if (heatmapData && heatmapData.length > 0) {
      const imageData = ctx.createImageData(frameWidth, frameHeight);
      const data = imageData.data;

      // Check if heatmap data is RGB (thermal colored) or grayscale
      const isRGB = heatmapData.length === frameWidth * frameHeight * 3;

      if (isRGB) {
        // Thermal colored RGB data from backend (OpenCV COLORMAP_JET)
        for (let i = 0; i < frameWidth * frameHeight; i++) {
          const pixelIndex = i * 4;
          const rgbIndex = i * 3;
          
          // OpenCV returns BGR, convert to RGB
          data[pixelIndex] = heatmapData[rgbIndex + 2];     // R
          data[pixelIndex + 1] = heatmapData[rgbIndex + 1]; // G
          data[pixelIndex + 2] = heatmapData[rgbIndex];     // B
          
          // Apply ROI mask if provided (black outside ROI)
          if (roiMask && roiMask[i] === 0) {
            data[pixelIndex] = 0;     // R
            data[pixelIndex + 1] = 0; // G
            data[pixelIndex + 2] = 0; // B
          }
          
          data[pixelIndex + 3] = 255; // Alpha (fully opaque)
        }
      } else {
        // Grayscale intensity data - apply thermal colormap manually
        for (let i = 0; i < heatmapData.length; i++) {
          const intensity = heatmapData[i] / 255.0; // Convert to 0-1 for color mapping
          const pixelIndex = i * 4;

          // Apply ROI mask if provided (black outside ROI)
          if (roiMask && roiMask[i] === 0) {
            data[pixelIndex] = 0;     // R
            data[pixelIndex + 1] = 0; // G
            data[pixelIndex + 2] = 0; // B
            data[pixelIndex + 3] = 0; // Alpha (transparent)
            continue;
          }

          // Thermal color mapping (blue -> green/yellow -> orange/red)
          if (intensity < 0.25) {
            // Low intensity: Blue to Cyan
            const t = intensity / 0.25;
            data[pixelIndex] = 0; // R
            data[pixelIndex + 1] = Math.floor(100 + t * 155); // G
            data[pixelIndex + 2] = 255; // B
          } else if (intensity < 0.5) {
            // Medium-low intensity: Cyan to Green
            const t = (intensity - 0.25) / 0.25;
            data[pixelIndex] = 0; // R
            data[pixelIndex + 1] = 255; // G
            data[pixelIndex + 2] = Math.floor(255 - t * 255); // B
          } else if (intensity < 0.75) {
            // Medium-high intensity: Green to Yellow
            const t = (intensity - 0.5) / 0.25;
            data[pixelIndex] = Math.floor(t * 255); // R
            data[pixelIndex + 1] = 255; // G
            data[pixelIndex + 2] = 0; // B
          } else {
            // High intensity: Yellow to Red
            const t = (intensity - 0.75) / 0.25;
            data[pixelIndex] = 255; // R
            data[pixelIndex + 1] = Math.floor(255 - t * 255); // G
            data[pixelIndex + 2] = 0; // B
          }

          data[pixelIndex + 3] = 255; // Alpha (fully opaque)
        }
      }

      ctx.putImageData(imageData, 0, 0);
    } else {
      // Display current density info when no heatmap data
      ctx.fillStyle = "white";
      ctx.font = "bold 16px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(`Heatmap Canvas: ${frameWidth}x${frameHeight}`, 10, 30);
      ctx.fillText(`Current Density: ${density.toFixed(2)} p/m²`, 10, 50);
      ctx.fillText(`Waiting for heatmap data...`, 10, 70);
    }

  }, [frameWidth, frameHeight, density, heatmapData, roiMask]);

  return (
    <Card className="w-full">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">
          Camera {cameraIndex + 1} - {cameraLabel} Heatmap
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="w-full h-48 bg-gray-900 rounded overflow-hidden">
          <canvas ref={canvasRef} className="w-full h-full object-contain" />
        </div>
        <div className="mt-3 space-y-2">
          <p className="text-xs font-semibold text-gray-700">Heatmap Info:</p>
          <div className="grid grid-cols-2 gap-2 text-xs text-gray-600">
            <div>
              <span className="font-medium">Resolution:</span> {frameWidth}x{frameHeight}
            </div>
            <div>
              <span className="font-medium">Density:</span> {density.toFixed(2)} p/m²
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default HeatmapVisualization;
