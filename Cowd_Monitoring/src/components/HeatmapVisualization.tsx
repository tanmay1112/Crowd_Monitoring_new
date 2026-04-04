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
}

export const HeatmapVisualization: React.FC<HeatmapProps> = ({
  cameraIndex,
  cameraLabel,
  density,
  maxDensity,
  safeDensityThreshold = 4,
  warningDensityThreshold = 8,
  dangerDensityThreshold = 12,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Set canvas size
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;

    // Clear canvas
    ctx.fillStyle = "#f5f5f5";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Safety thresholds: Safe < 4, Warning 4-8, Danger > 8
    const SAFE_THRESHOLD = safeDensityThreshold;
    const WARNING_THRESHOLD = warningDensityThreshold;
    const DANGER_THRESHOLD = dangerDensityThreshold;
    
    // Calculate intensity relative to danger threshold
    const normalizedDensity = Math.min(density / DANGER_THRESHOLD, 1);

    // Create gradient based on density levels
    const gradient = ctx.createLinearGradient(0, 0, canvas.width, 0);

    // Color mapping: Green (Safe) -> Yellow (Warning) -> Red (Danger)
    if (density < SAFE_THRESHOLD) {
      // Safe zone: Green
      gradient.addColorStop(0, "#00AA00");
      gradient.addColorStop(normalizedDensity, "#00AA00");
      gradient.addColorStop(1, "#CCFFCC");
    } else if (density < WARNING_THRESHOLD) {
      // Warning zone: Yellow transitioning to Orange
      gradient.addColorStop(0, "#FFFF00");
      gradient.addColorStop(normalizedDensity, "#FF8800");
      gradient.addColorStop(1, "#FFDDCC");
    } else {
      // Danger zone: Red
      gradient.addColorStop(0, "#FF0000");
      gradient.addColorStop(Math.min(normalizedDensity, 1), "#FF0000");
      gradient.addColorStop(1, "#FFCCCC");
    }

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width * normalizedDensity, canvas.height);

    // Add border
    ctx.strokeStyle = "#ccc";
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, canvas.width, canvas.height);

    // Add text with density value and zone
    const zoneLabel = density < SAFE_THRESHOLD ? "SAFE" : density < WARNING_THRESHOLD ? "WARNING" : "DANGER";
    const textColor = density < SAFE_THRESHOLD ? "#006600" : density < WARNING_THRESHOLD ? "#666600" : "#660000";
    
    ctx.fillStyle = textColor;
    ctx.font = "bold 14px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${density.toFixed(2)} p/m² (${zoneLabel})`, canvas.width / 2, canvas.height / 2);
  }, [density, maxDensity]);

  return (
    <Card className="w-full">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">
          Camera {cameraIndex + 1} - {cameraLabel} Heatmap
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="w-full h-24 bg-gray-100 rounded">
          <canvas ref={canvasRef} className="w-full h-full" />
        </div>
        <div className="mt-3 space-y-2">
          <p className="text-xs font-semibold text-gray-700">Custom Thresholds:</p>
          <div className="grid grid-cols-3 gap-2 text-xs text-gray-600">
            <div className="flex items-center gap-1">
              <div className="w-4 h-4 bg-green-500 rounded"></div>
              <span>Safe: &lt;{safeDensityThreshold}</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-4 h-4 bg-yellow-500 rounded"></div>
              <span>Warning: {warningDensityThreshold.toFixed(1)}</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-4 h-4 bg-red-500 rounded"></div>
              <span>Danger: ≥{dangerDensityThreshold.toFixed(1)}</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default HeatmapVisualization;
