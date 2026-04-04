import React, { useRef, useEffect, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertCircle, Play, Square } from "lucide-react";
import api from "@/lib/api";

interface CameraMonitorBlockProps {
  cameraId: string;
  cameraLabel: string;
  cameraIndex: number;
  cameras: { deviceId: string; label: string }[];
  onCameraChange?: (newCameraId: string) => void;
  onStatsUpdate?: (stats: { 
    density: number; 
    count: number; 
    maxDensity: number; 
    avgDensity: number;
    safeDensityThreshold: number;
    warningDensityThreshold: number;
    dangerDensityThreshold: number;
  }) => void;
}

interface CameraDensityData {
  timestamp: number;
  density: number;
  count: number;
}

export const CameraMonitorBlock: React.FC<CameraMonitorBlockProps> = ({
  cameraId,
  cameraLabel,
  cameraIndex,
  cameras,
  onCameraChange,
  onStatsUpdate,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fps, setFps] = useState(0);
  
  // Allow changing which camera device to use
  const [selectedCameraId, setSelectedCameraId] = useState(cameraId);
  
  // Custom density thresholds for this camera
  const [safeDensityThreshold, setSafeDensityThreshold] = useState(4);
  const [warningDensityThreshold, setWarningDensityThreshold] = useState(8);
  const [dangerDensityThreshold, setDangerDensityThreshold] = useState(12);

  // Stats tracking
  const [currentDensity, setCurrentDensity] = useState(0);
  const [currentCount, setCurrentCount] = useState(0);
  const [maxDensity, setMaxDensity] = useState(0);
  const [avgDensity, setAvgDensity] = useState(0);
  const [riskLevel, setRiskLevel] = useState<"safe" | "warning" | "danger">(
    "safe"
  );

  // Processing state
  const processingRef = useRef(false);
  const frameCountRef = useRef(0);
  const lastFrameTimeRef = useRef(Date.now());

  // Report stats to parent component
  useEffect(() => {
    if (onStatsUpdate && isCameraActive) {
      onStatsUpdate({
        density: currentDensity,
        count: currentCount,
        maxDensity: maxDensity,
        avgDensity: avgDensity,
        safeDensityThreshold,
        warningDensityThreshold,
        dangerDensityThreshold,
      });
    }
  }, [currentDensity, currentCount, maxDensity, avgDensity, isCameraActive, safeDensityThreshold, warningDensityThreshold, dangerDensityThreshold, onStatsUpdate]);

  // Start webcam for this camera
  const startCamera = async () => {
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          deviceId: selectedCameraId ? { exact: selectedCameraId } : undefined,
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setIsCameraActive(true);
        processingRef.current = true;
        frameCountRef.current = 0;

        videoRef.current.onloadedmetadata = () => {
          console.log(`📹 Camera ${cameraIndex + 1} (${cameraLabel}) stream loaded`);
          processFrames();
        };
      }
    } catch (err) {
      setError(
        `Camera access denied: ${err instanceof Error ? err.message : "Unknown error"}`
      );
      console.error("Camera error:", err);
    }
  };

  // Stop webcam for this camera
  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      setIsCameraActive(false);
      processingRef.current = false;

      // Clear the display canvas to black
      if (displayCanvasRef.current) {
        const displayCanvas = displayCanvasRef.current;
        const ctx = displayCanvas.getContext("2d");
        if (ctx) {
          if (displayCanvas.width === 0 || displayCanvas.height === 0) {
            displayCanvas.width = 1280;
            displayCanvas.height = 720;
          }
          ctx.fillStyle = "#000000";
          ctx.fillRect(0, 0, displayCanvas.width, displayCanvas.height);
        }
      }
    }
  };

  // Process frames continuously
  const processFrames = async () => {
    if (
      !processingRef.current ||
      !videoRef.current ||
      !canvasRef.current ||
      !displayCanvasRef.current
    ) {
      return;
    }

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const displayCanvas = displayCanvasRef.current;
    const ctx = canvas.getContext("2d");
    const displayCtx = displayCanvas.getContext("2d");

    if (!ctx || !displayCtx) return;

    const processFrame = async () => {
      if (!processingRef.current || video.paused || video.ended) return;

      try {
        // Set canvas size to match video
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        displayCanvas.width = video.videoWidth;
        displayCanvas.height = video.videoHeight;

        // Draw current frame on capture canvas
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        // ALWAYS show raw video frame on display canvas (real-time preview)
        displayCtx.drawImage(video, 0, 0, displayCanvas.width, displayCanvas.height);

        // Convert canvas to base64
        const frameData = canvas.toDataURL("image/jpeg", 0.8);

        // Send to backend for detection with current stats
        if (!isProcessing) {
          setIsProcessing(true);

          try {
            const result = await api.detectFrame(frameData, {
              current_density: currentDensity,
              max_density: maxDensity,
              avg_density: avgDensity,
              fps: fps,
              risk_level: riskLevel,
            });

            if (result.status === "success") {
              const newDensity = result.density || 0;
              const newCount = result.crowd_count || 0;

              // Update current stats
              setCurrentDensity(newDensity);
              setCurrentCount(newCount);

              // Determine risk level using custom thresholds
              let newRiskLevel: "safe" | "warning" | "danger" = "safe";
              if (newDensity > dangerDensityThreshold) {
                newRiskLevel = "danger";
              } else if (newDensity > warningDensityThreshold) {
                newRiskLevel = "warning";
              }
              setRiskLevel(newRiskLevel);

              // Update max and average
              setMaxDensity((prev) => Math.max(prev, newDensity));
              setAvgDensity((prev) => (prev + newDensity) / 2);

              // Display annotated frame on display canvas
              if (result.annotated_frame) {
                const img = new Image();
                img.onload = () => {
                  if (displayCtx) {
                    displayCtx.drawImage(img, 0, 0, displayCanvas.width, displayCanvas.height);
                  }
                };
                img.onerror = () => {
                  console.error("Failed to load annotated frame");
                };
                img.src = `data:image/jpeg;base64,${result.annotated_frame}`;
              }
            }
          } catch (fetchErr) {
            console.error("Error calling detectFrame:", fetchErr);
          }

          setIsProcessing(false);

          // Update FPS
          const now = Date.now();
          const deltaTime = now - lastFrameTimeRef.current;
          if (deltaTime >= 1000) {
            setFps(frameCountRef.current);
            frameCountRef.current = 0;
            lastFrameTimeRef.current = now;
          }
          frameCountRef.current++;
        }
      } catch (err) {
        console.error("Frame processing error:", err);
      }

      // Process next frame at ~30fps
      setTimeout(processFrame, 33);
    };

    processFrame();
  };

  const getRiskColor = (risk: string) => {
    switch (risk) {
      case "danger":
        return "border-red-500 bg-red-50";
      case "warning":
        return "border-yellow-500 bg-yellow-50";
      default:
        return "border-green-500 bg-green-50";
    }
  };

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between">
          <span>
            Camera {cameraIndex + 1} - {cameraLabel}
          </span>
          <span className="text-sm font-normal text-muted-foreground">
            FPS: {fps}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Video Display */}
        <div className="relative bg-black rounded-lg overflow-hidden aspect-video">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            className="hidden"
          />
          <canvas ref={canvasRef} className="hidden" />
          <canvas ref={displayCanvasRef} className="w-full h-full" />

          {!isCameraActive && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/80">
              <div className="text-center">
                <AlertCircle className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                <p className="text-gray-300">Camera not active</p>
                <p className="text-sm text-gray-400">
                  Click "Start Camera" to begin streaming
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Error Messages */}
        {error && (
          <Alert className="bg-red-50 border-red-200">
            <AlertCircle className="h-4 w-4 text-red-600" />
            <AlertDescription className="text-red-800">{error}</AlertDescription>
          </Alert>
        )}

        {/* Controls */}
        <div className="space-y-3">
          {/* Density Threshold Configuration */}
          <div className="bg-blue-50 p-3 rounded-lg border border-blue-200">
            <label className="block text-sm font-semibold text-blue-900 mb-3">
               Density Thresholds (people/m²)
            </label>
            <style>{`
              input[type="number"]::-webkit-outer-spin-button,
              input[type="number"]::-webkit-inner-spin-button {
                -webkit-appearance: none;
                margin: 0;
              }
              input[type="number"] {
                -moz-appearance: textfield;
              }
            `}</style>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  🟢 Safe Max 
                </label>
                <input
                  type="number"
                  value={safeDensityThreshold === 0 ? "" : safeDensityThreshold}
                  onChange={(e) => {
                    const rawValue = e.target.value.trim();
                    // If empty, set to 0
                    if (rawValue === "") {
                      setSafeDensityThreshold(0);
                      setWarningDensityThreshold(0);
                      setDangerDensityThreshold(0);
                      return;
                    }
                    // Parse and validate
                    const newSafe = parseFloat(rawValue);
                    if (!isNaN(newSafe) && newSafe >= 0) {
                      setSafeDensityThreshold(newSafe);
                      setWarningDensityThreshold(Number((newSafe * 1.5).toFixed(2)));
                      setDangerDensityThreshold(Number((newSafe * 2).toFixed(2)));
                    }
                  }}
                  disabled={isCameraActive}
                  step="any"
                  min="0"
                  className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-blue-500 disabled:bg-gray-100"
                  placeholder="e.g. 4"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  🟡 Warning 
                </label>
                <input
                  type="number"
                  value={warningDensityThreshold.toFixed(2)}
                  disabled
                  className="w-full px-2 py-1 border border-gray-300 rounded text-sm bg-gray-50 text-gray-600 cursor-not-allowed"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  🔴 Danger 
                </label>
                <input
                  type="number"
                  value={dangerDensityThreshold.toFixed(2)}
                  disabled
                  className="w-full px-2 py-1 border border-gray-300 rounded text-sm bg-gray-50 text-gray-600 cursor-not-allowed"
                />
              </div>
            </div>
            {/* <p className="text-xs text-blue-700 mt-2">
              ℹ️ Edit Safe max only. Warning = Safe × 1.5, Danger = Safe × 2 (auto-calculated).
            </p> */}
          </div>

          {/* Camera Selection */}
          {cameras.length > 1 && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                📷 Select Camera Device
              </label>
              <select
                value={selectedCameraId}
                onChange={(e) => {
                  setSelectedCameraId(e.target.value);
                  if (onCameraChange) onCameraChange(e.target.value);
                }}
                disabled={isCameraActive}
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-teal-500 focus:border-teal-500"
              >
                {cameras.map((camera) => (
                  <option key={camera.deviceId} value={camera.deviceId}>
                    {camera.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Buttons */}
          <div className="flex gap-4">
            <Button
              onClick={startCamera}
              disabled={isCameraActive}
              className="flex-1 gap-2"
            >
              <Play className="w-4 h-4" />
              Start Camera
            </Button>
            <Button
              onClick={stopCamera}
              disabled={!isCameraActive}
              variant="destructive"
              className="flex-1 gap-2"
            >
              <Square className="w-4 h-4" />
              Stop Camera
            </Button>
          </div>
        </div>

        {/* Stats */}
        {isCameraActive && (
          <div className={`p-4 rounded-lg border-2 ${getRiskColor(riskLevel)}`}>
            <div className="grid grid-cols-2 gap-4 text-sm mb-4">
              <div className="bg-white/50 p-2 rounded">
                <p className="text-gray-600 text-xs">Crowd Count</p>
                <p className="text-2xl font-bold text-gray-900">{currentCount}</p>
              </div>
              <div className="bg-white/50 p-2 rounded">
                <p className="text-gray-600 text-xs">FPS</p>
                <p className="text-2xl font-bold text-gray-900">{fps}</p>
              </div>
              <div className="bg-white/50 p-2 rounded">
                <p className="text-gray-600 text-xs">Current Density</p>
                <p className="text-lg font-bold text-gray-900">{currentDensity.toFixed(2)} p/m²</p>
              </div>
              <div className="bg-white/50 p-2 rounded">
                <p className="text-gray-600 text-xs">Max Density</p>
                <p className="text-lg font-bold text-gray-900">{maxDensity.toFixed(2)} p/m²</p>
              </div>
              <div className="bg-white/50 p-2 rounded col-span-2">
                <p className="text-gray-600 text-xs">Average Density</p>
                <p className="text-lg font-bold text-gray-900">{avgDensity.toFixed(2)} p/m²</p>
              </div>
            </div>
            <p className="text-center font-semibold text-lg uppercase">
              Zone: <span className={riskLevel === "danger" ? "text-red-600" : riskLevel === "warning" ? "text-yellow-600" : "text-green-600"}>{riskLevel}</span>
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default CameraMonitorBlock;
