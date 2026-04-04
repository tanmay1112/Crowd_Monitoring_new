import React, { useRef, useEffect, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  Play,
  Square,
  Wifi,
  WifiOff,
} from "lucide-react";
import api from "@/lib/api";

interface DetectionResult {
  crowd_count: number;
  density: number;
}

interface AlertData {
  timestamp: number;
  risk_level: "safe" | "warning" | "danger";
  crowd_count: number;
  density: number;
}

export const MonitorDashboard: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fps, setFps] = useState(0);
  
  // Camera selection
  const [cameras, setCameras] = useState<{ deviceId: string; label: string }[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>("");

  // Stats tracking
  const [currentDensity, setCurrentDensity] = useState(0);
  const [currentCount, setCurrentCount] = useState(0);
  const [maxDensity, setMaxDensity] = useState(0);
  const [avgDensity, setAvgDensity] = useState(0);
  const [densityHistory, setDensityHistory] = useState<number[]>([]);
  const [riskLevel, setRiskLevel] = useState<"safe" | "warning" | "danger">(
    "safe"
  );
  const [alerts, setAlerts] = useState<AlertData[]>([]);

  // Processing state
  const processingRef = useRef(false);
  const frameCountRef = useRef(0);
  const startTimeRef = useRef(Date.now());
  const lastFrameTimeRef = useRef(Date.now());

  // Health check
  useEffect(() => {
    const checkConnection = async () => {
      try {
        await api.healthCheck();
        setIsConnected(true);
        setError(null);
      } catch (err) {
        setIsConnected(false);
        setError(
          "Cannot connect to backend API. Make sure the backend server is running on port 5000."
        );
      }
    };

    checkConnection();
    const interval = setInterval(checkConnection, 5000);
    return () => clearInterval(interval);
  }, []);

  // Enumerate available cameras
  useEffect(() => {
    const getCameras = async () => {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices.filter((device) => device.kind === "videoinput");
        
        if (videoInputs.length > 0) {
          setCameras(
            videoInputs.map((device) => ({
              deviceId: device.deviceId,
              label: device.label || `Camera ${videoInputs.indexOf(device) + 1}`,
            }))
          );
          // Select first camera by default
          setSelectedCameraId(videoInputs[0].deviceId);
          console.log(`📷 Found ${videoInputs.length} camera(s)`);
        }
      } catch (err) {
        console.error("Error enumerating cameras:", err);
      }
    };

    getCameras();
  }, []);

  // Start webcam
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
        startTimeRef.current = Date.now();
        
        // Wait for video to load metadata before starting frame processing
        videoRef.current.onloadedmetadata = () => {
          console.log("📹 Video stream loaded, starting frame processing...");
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

  // Stop webcam
  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      setIsCameraActive(false);
      processingRef.current = false;

      // Clear the display canvas to black completely
      if (displayCanvasRef.current) {
        const displayCanvas = displayCanvasRef.current;
        const ctx = displayCanvas.getContext("2d");
        if (ctx) {
          // Set canvas to a size if not already set
          if (displayCanvas.width === 0 || displayCanvas.height === 0) {
            displayCanvas.width = 1280;
            displayCanvas.height = 720;
          }
          // Fill entire canvas with black
          ctx.fillStyle = "#000000";
          ctx.fillRect(0, 0, displayCanvas.width, displayCanvas.height);
          console.log("🔲 Canvas cleared to black");
        }
      }
    }
  };

  // Process frames continuously
  const processFrames = async () => {
    if (!processingRef.current || !videoRef.current || !canvasRef.current || !displayCanvasRef.current) {
      return;
    }

    const video = videoRef.current;
    const canvas = canvasRef.current;  // Hidden capture canvas
    const displayCanvas = displayCanvasRef.current;  // Visible display canvas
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

        console.log("📐 Canvas dimensions:", {
          video_width: video.videoWidth,
          video_height: video.videoHeight,
          canvas_width: canvas.width,
          canvas_height: canvas.height,
          display_canvas_width: displayCanvas.width,
          display_canvas_height: displayCanvas.height,
        });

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

            console.log("📦 Backend response:", {
              status: result.status,
              has_annotated_frame: !!result.annotated_frame,
              crowd_count: result.crowd_count,
              density: result.density,
            });

            if (result.status === "success") {
              const newDensity = result.density || 0;
              const newCount = result.crowd_count || 0;

              // Update current stats
              setCurrentDensity(newDensity);
              setCurrentCount(newCount);

              // Determine risk level
              let newRiskLevel: "safe" | "warning" | "danger" = "safe";
              if (newDensity > 8) {
                newRiskLevel = "danger";
              } else if (newDensity > 4) {
                newRiskLevel = "warning";
              }
              setRiskLevel(newRiskLevel);

              // Update history for forecasting
              setDensityHistory((prev) => {
                const updated = [...prev, newDensity];
                return updated.slice(-300);
              });

              // Update max and average
              setMaxDensity((prev) => Math.max(prev, newDensity));
              setAvgDensity((prev) => {
                return (prev + newDensity) / 2;
              });

              // Display annotated frame on display canvas
              if (result.annotated_frame) {
                const img = new Image();
                img.onload = () => {
                  console.log("🖼️ Image loaded, rendering to canvas...");
                  if (displayCtx) {
                    displayCtx.fillStyle = "black";
                    displayCtx.fillRect(0, 0, displayCanvas.width, displayCanvas.height);
                    displayCtx.drawImage(img, 0, 0, displayCanvas.width, displayCanvas.height);
                    console.log("✅ Canvas updated with annotated frame");
                  }
                };
                img.onerror = () => {
                  console.error("❌ Failed to load annotated frame image");
                  // Fallback: show raw video frame
                  displayCtx.drawImage(video, 0, 0, displayCanvas.width, displayCanvas.height);
                };
                img.src = `data:image/jpeg;base64,${result.annotated_frame}`;
              } else {
                console.warn("⚠️ No annotated_frame in response, raw video visible");
              }

              // Generate alerts
              if (newRiskLevel !== "safe") {
                const newAlert: AlertData = {
                  timestamp: Date.now(),
                  risk_level: newRiskLevel,
                  crowd_count: newCount,
                  density: newDensity,
                };
                setAlerts((prev) => [newAlert, ...prev.slice(0, 9)]);
              }

              // Check for forecasting alerts
              if (densityHistory.length > 30) {
                const recentDensity = densityHistory.slice(-30);
                const avgRecentDensity =
                  recentDensity.reduce((a, b) => a + b, 0) / recentDensity.length;
                const trend =
                  newDensity > avgRecentDensity ? "increasing" : "decreasing";

                if (trend === "increasing" && newRiskLevel === "warning") {
                  console.log("⚠️ Trend alert: Density increasing towards danger");
                }
              }
            }
          } catch (fetchErr) {
            console.error("Error calling detectFrame:", fetchErr);
            // Raw video already showing from earlier draw, no need to redraw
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
        // Fallback: display raw video
        try {
          displayCtx.drawImage(video, 0, 0, displayCanvas.width, displayCanvas.height);
        } catch (e) {
          console.error("Fallback display error:", e);
        }
      }

      // Process next frame at ~30fps
      setTimeout(processFrame, 33);
    };

    processFrame();
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (isCameraActive) {
        stopCamera();
      }
    };
  }, [isCameraActive]);

  const getRiskColor = (level: string) => {
    switch (level) {
      case "danger":
        return "bg-red-100 border-red-300 text-red-800";
      case "warning":
        return "bg-yellow-100 border-yellow-300 text-yellow-800";
      case "safe":
        return "bg-green-100 border-green-300 text-green-800";
      default:
        return "bg-gray-100 border-gray-300 text-gray-800";
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto p-6 space-y-6">
      {/* Connection Status */}
      <Alert
        className={
          isConnected
            ? "bg-green-50 border-green-200"
            : "bg-red-50 border-red-200"
        }
      >
        {isConnected ? (
          <Wifi className="h-4 w-4 text-green-600" />
        ) : (
          <WifiOff className="h-4 w-4 text-red-600" />
        )}
        <AlertDescription>
          {isConnected ? (
            <span className="text-green-800">
              ✅ Connected to backend API (localhost:5000)
            </span>
          ) : (
            <span className="text-red-800">
              ❌ Backend API is not responding. Please start the backend server.
            </span>
          )}
        </AlertDescription>
      </Alert>

      {/* Error Messages */}
      {error && (
        <Alert className="bg-red-50 border-red-200">
          <AlertCircle className="h-4 w-4 text-red-600" />
          <AlertDescription className="text-red-800">{error}</AlertDescription>
        </Alert>
      )}

      {/* Camera Feed */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Live Webcam Feed</span>
            <span className="text-sm font-normal text-muted-foreground">
              FPS: {fps}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative bg-black rounded-lg overflow-hidden aspect-video">
            {/* Hidden video element for capturing frames */}
            <video
              ref={videoRef}
              autoPlay
              playsInline
              className="hidden"
            />
            
            {/* Hidden canvas for capturing frames from video */}
            <canvas
              ref={canvasRef}
              className="hidden"
            />
            
            {/* Visible canvas displaying annotated frame */}
            <canvas
              ref={displayCanvasRef}
              className="w-full h-full"
            />
            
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

          {/* Controls */}
          <div className="space-y-3">
            {/* Camera Selection */}
            {cameras.length > 0 && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  📷 Select Camera
                </label>
                <select
                  value={selectedCameraId}
                  onChange={(e) => setSelectedCameraId(e.target.value)}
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
                disabled={isCameraActive || !isConnected}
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
        </CardContent>
      </Card>

      {/* Live Statistics */}
      {isCameraActive && (
        <>
          {/* Risk Level */}
          <Card
            className={`border-2 ${getRiskColor(riskLevel)}`}
          >
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {riskLevel === "danger" && (
                  <AlertTriangle className="h-5 w-5 text-red-600" />
                )}
                {riskLevel === "warning" && (
                  <AlertCircle className="h-5 w-5 text-yellow-600" />
                )}
                {riskLevel === "safe" && (
                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                )}
                Risk Level: {riskLevel.toUpperCase()}
              </CardTitle>
            </CardHeader>
          </Card>

          {/* Statistics Grid */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-medium">
                  Current Count
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{currentCount}</div>
                <p className="text-xs text-gray-600 mt-1">people detected</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-medium">
                  Current Density
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">
                  {currentDensity.toFixed(2)}
                </div>
                <p className="text-xs text-gray-600 mt-1">people/m²</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-medium">
                  Max Density
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">
                  {maxDensity.toFixed(2)}
                </div>
                <p className="text-xs text-gray-600 mt-1">recorded peak</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-medium">
                  Avg Density
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">
                  {avgDensity.toFixed(2)}
                </div>
                <p className="text-xs text-gray-600 mt-1">rolling average</p>
              </CardContent>
            </Card>
          </div>

          {/* Alerts Section */}
          {alerts.length > 0 && (
            <Card className="border-orange-200 bg-orange-50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-orange-900">
                  <AlertTriangle className="h-5 w-5" />
                  Recent Alerts ({alerts.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 max-h-48 overflow-y-auto">
                  {alerts.map((alert, index) => (
                    <li
                      key={index}
                      className="text-sm text-orange-800 flex items-start gap-2 p-2 bg-white/50 rounded"
                    >
                      <span className="text-orange-600 font-bold">•</span>
                      <div className="flex-1">
                        <span className="font-medium">
                          {alert.risk_level.toUpperCase()} ALERT
                        </span>
                        <p className="text-xs text-orange-700">
                          {alert.crowd_count} people detected, Density:{" "}
                          {alert.density.toFixed(2)} people/m²
                        </p>
                        <p className="text-xs text-gray-600">
                          {new Date(alert.timestamp).toLocaleTimeString()}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* Info Card */}
      <Card className="bg-blue-50 border-blue-200">
        <CardHeader>
          <CardTitle className="text-blue-900">ℹ️ How it works</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-blue-800">
          <ul className="list-disc list-inside space-y-1">
            <li>Click "Start Camera" to begin real-time monitoring</li>
            <li>
              Frames are analyzed 30fps using YOLO for crowd detection
            </li>
            <li>Crowd density is calculated in real-time</li>
            <li>Red alerts appear when density exceeds safe thresholds</li>
            <li>Yellow warnings indicate elevated density (caution zone)</li>
            <li>Green indicates safe crowd levels</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
};

export default MonitorDashboard;
