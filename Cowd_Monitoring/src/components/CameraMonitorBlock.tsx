import React, { useRef, useEffect, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertCircle, Play, Square } from "lucide-react";
import api from "@/lib/api";
import { useCameraContext } from "@/contexts/CameraContext";

interface CameraMonitorBlockProps {
  cameraId: string;
  cameraLabel: string;
  cameraIndex: number;
  cameras: { deviceId: string; label: string }[];
  totalCoverageArea?: number;
  monitoringArea?: number;
  selectedGridBoxes?: Set<string>;
  gridDimensions?: { rows: number; cols: number };
  dangerStatus?: 'safe' | 'warning' | 'danger';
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
  totalCoverageArea = 300,
  monitoringArea = 100,
  selectedGridBoxes = new Set(),
  gridDimensions = { rows: 15, cols: 20 },
  dangerStatus = 'safe',
  onCameraChange,
  onStatsUpdate,
}) => {
  const { updateCameraFrame, updateCameraHeatmap, updateCameraStats, setCameraStreamStatus, setCameraStreamRef, getCamera } = useCameraContext();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const heatmapCanvasRef = useRef<HTMLCanvasElement>(null);

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fps, setFps] = useState(0);
  const [detectionActive, setDetectionActive] = useState(false);
  const [lastDetectionBoxes, setLastDetectionBoxes] = useState<Set<string>>(new Set());
  
  // Detection stabilization
  const [detectionHistory, setDetectionHistory] = useState<number[]>([]);
  const [stableCount, setStableCount] = useState(0);
  const [lastDetectionTime, setLastDetectionTime] = useState(0);
  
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

  // Comprehensive detection stabilization with debouncing
  const stabilizeDetection = (newCount: number) => {
    const now = Date.now();
    const timeSinceLastDetection = now - lastDetectionTime;
    
    // Minimum 3 seconds between updates to prevent flickering
    if (timeSinceLastDetection < 3000) {
      return stableCount;
    }
    
    // Add new detection to history
    const newHistory = [...detectionHistory, newCount].slice(-10); // Keep last 10 detections
    setDetectionHistory(newHistory);
    
    // Calculate weighted average for stability (more recent = more weight)
    const weightedAverage = newHistory.reduce((sum, count, index) => {
      const weight = (index + 1) / newHistory.length; // Newer = more weight
      return sum + (count * weight);
    }, 0) / newHistory.reduce((sum, _, index) => sum + ((index + 1) / newHistory.length), 0);
    
    // Only update if change is significant (>10% difference)
    const percentChange = Math.abs(weightedAverage - stableCount) / Math.max(stableCount, 1);
    if (percentChange < 0.1) {
      return stableCount; // Ignore small fluctuations
    }
    
    setStableCount(Math.round(weightedAverage));
    setLastDetectionTime(now);
    return Math.round(weightedAverage);
  };

  // Processing state
  const processingRef = useRef(false);
  const frameCountRef = useRef(0);
  const lastFrameTimeRef = useRef(Date.now());

  // Restore stream on mount if camera is already active
  useEffect(() => {
    const cameraData = getCamera(cameraId);
    console.log(`Checking camera ${cameraId} for stream restoration:`, cameraData?.streamStatus);
    
    if (cameraData && cameraData.streamStatus === 'active' && cameraData.videoStreamRef && videoRef.current) {
      console.log(`Restoring stream for camera ${cameraIndex + 1} (${cameraLabel})`);
      videoRef.current.srcObject = cameraData.videoStreamRef;
      videoRef.current.muted = true;
      
      // Ensure video plays
      videoRef.current.play().then(() => {
        console.log('Restored video is playing');
      }).catch(err => {
        console.error('Error playing restored video:', err);
      });
      
      setIsCameraActive(true);
      processingRef.current = true;
      frameCountRef.current = 0;
      
      videoRef.current.onloadedmetadata = () => {
        console.log(`📹 Camera ${cameraIndex + 1} (${cameraLabel}) stream restored`);
        console.log('Video dimensions:', videoRef.current.videoWidth, 'x', videoRef.current.videoHeight);
        processFrames();
      };
    }
  }, [cameraId, cameraIndex, cameraLabel, getCamera]);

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
      
      // Calculate prediction based on density trend
      const prediction = currentDensity > 2.5 ? 'Increasing' : currentDensity < 1.5 ? 'Decreasing' : 'Stable';
      
      // Update global camera context with stats
      updateCameraStats(cameraId, {
        crowdCount: currentCount,
        density: currentDensity,
        riskLevel: riskLevel,
        fps: fps,
        avgDensity: avgDensity,
        maxDensity: maxDensity,
        prediction: prediction,
      });
    }
  }, [currentDensity, currentCount, maxDensity, avgDensity, isCameraActive, safeDensityThreshold, warningDensityThreshold, dangerDensityThreshold, onStatsUpdate, cameraId, riskLevel, fps, updateCameraStats]);

  // Start webcam for this camera
  const startCamera = async () => {
    try {
      setError(null);
      console.log(`Starting camera ${cameraIndex + 1} (${cameraLabel})`);
      console.log('Available cameras:', cameras);
      console.log('Camera index:', cameraIndex);
      
      // Update global state to connecting
      setCameraStreamStatus(cameraId, 'connecting');
      
      // Use the camera device ID from the cameras array based on cameraIndex
      const actualDeviceId = cameras[cameraIndex]?.deviceId;
      
      console.log(`Using device ID:`, actualDeviceId);
      
      if (!actualDeviceId && cameras.length === 0) {
        throw new Error('No cameras available. Please grant camera permissions.');
      }
      
      const stream = await navigator.mediaDevices.getUserMedia({
        video: actualDeviceId 
          ? { deviceId: { exact: actualDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { width: { ideal: 1280 }, height: { ideal: 720 } },
      });

      console.log('Stream obtained successfully');

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.muted = true;
        
        // Ensure video plays
        videoRef.current.play().then(() => {
          console.log('Video is playing');
        }).catch(err => {
          console.error('Error playing video:', err);
        });
        
        setIsCameraActive(true);
        processingRef.current = true;
        frameCountRef.current = 0;

        // Save stream reference to global context
        setCameraStreamRef(cameraId, stream);

        // Update global state to active
        setCameraStreamStatus(cameraId, 'active');

        videoRef.current.onloadedmetadata = () => {
          console.log(`📹 Camera ${cameraIndex + 1} (${cameraLabel}) stream loaded`);
          console.log('Video dimensions:', videoRef.current.videoWidth, 'x', videoRef.current.videoHeight);
          processFrames();
        };
      }
    } catch (err) {
      const errorMessage = `Camera access denied: ${err instanceof Error ? err.message : "Unknown error"}`;
      setError(errorMessage);
      console.error("Camera error:", err);
      // Update global state to error
      setCameraStreamStatus(cameraId, 'error');
    }
  };

  // Stop webcam for this camera
  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      setIsCameraActive(false);
      processingRef.current = false;

      // Update global state to idle (offline)
      setCameraStreamStatus(cameraId, 'idle');
      
      // Clear stream reference from global context
      setCameraStreamRef(cameraId, null);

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

  // Draw grid overlay on video
  const drawGridOverlay = (displayCtx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {
    if (!selectedGridBoxes || selectedGridBoxes.size === 0) return;
    
    const { rows, cols } = gridDimensions;
    const boxWidth = canvas.width / cols;
    const boxHeight = canvas.height / rows;
    
    // Set grid style
    displayCtx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    displayCtx.lineWidth = 2;
    displayCtx.font = '12px Arial';
    displayCtx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    
    // Draw grid lines
    for (let row = 0; row <= rows; row++) {
      const y = row * boxHeight;
      displayCtx.beginPath();
      displayCtx.moveTo(0, y);
      displayCtx.lineTo(canvas.width, y);
      displayCtx.stroke();
    }
    
    for (let col = 0; col <= cols; col++) {
      const x = col * boxWidth;
      displayCtx.beginPath();
      displayCtx.moveTo(x, 0);
      displayCtx.lineTo(x, canvas.height);
      displayCtx.stroke();
    }
    
    // Highlight selected boxes
    selectedGridBoxes.forEach(boxId => {
      const [row, col] = boxId.split('-').map(Number);
      const x = col * boxWidth;
      const y = row * boxHeight;
      
      // Ensure boxes stay within canvas boundaries
      const actualBoxWidth = Math.min(boxWidth - 1, canvas.width - x - 1);
      const actualBoxHeight = Math.min(boxHeight - 1, canvas.height - y - 1);
      
      // Draw highlight for selected box (with padding to stay within boundaries)
      displayCtx.fillStyle = 'rgba(59, 130, 246, 0.3)'; // Blue with transparency
      displayCtx.fillRect(x + 0.5, y + 0.5, actualBoxWidth, actualBoxHeight);
      
      // Draw border for selected box (with padding to stay within boundaries)
      displayCtx.strokeStyle = 'rgba(59, 130, 246, 0.9)'; // Bright blue
      displayCtx.lineWidth = 2;
      displayCtx.strokeRect(x + 0.5, y + 0.5, actualBoxWidth, actualBoxHeight);
      
      // Add box number (positioned inside the box)
      displayCtx.fillStyle = 'rgba(255, 255, 255, 1)';
      displayCtx.font = 'bold 12px Arial';
      const textX = x + 3;
      const textY = y + 15;
      // Ensure text stays within box boundaries
      if (textX < canvas.width - 20 && textY < canvas.height - 5) {
        displayCtx.fillText(`${row}-${col}`, textX, textY);
      }
    });
    
    // Add grid info text
    displayCtx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    displayCtx.fillRect(10, 10, 200, 30);
    displayCtx.fillStyle = 'white';
    displayCtx.font = '12px Arial';
    displayCtx.fillText(`Grid: ${rows}×${cols} | Selected: ${selectedGridBoxes.size}`, 15, 30);
  };

  // Crop selected grid boxes for detection
  const cropSelectedBoxes = (sourceCanvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D) => {
    if (selectedGridBoxes.size === 0) return null;
    
    const { rows, cols } = gridDimensions;
    const boxWidth = sourceCanvas.width / cols;
    const boxHeight = sourceCanvas.height / rows;
    
    // Create a combined canvas for all selected boxes
    const combinedCanvas = document.createElement('canvas');
    const combinedCtx = combinedCanvas.getContext('2d');
    if (!combinedCtx) return null;
    
    // Calculate combined dimensions (arrange boxes in a grid)
    const boxCount = selectedGridBoxes.size;
    const gridCols = Math.ceil(Math.sqrt(boxCount));
    const gridRows = Math.ceil(boxCount / gridCols);
    
    combinedCanvas.width = boxWidth * gridCols;
    combinedCanvas.height = boxHeight * gridRows;
    
    // Fill with black background
    combinedCtx.fillStyle = '#000000';
    combinedCtx.fillRect(0, 0, combinedCanvas.width, combinedCanvas.height);
    
    // Copy each selected box to the combined canvas
    let index = 0;
    selectedGridBoxes.forEach(boxId => {
      const [row, col] = boxId.split('-').map(Number);
      const sourceX = col * boxWidth;
      const sourceY = row * boxHeight;
      
      const destCol = index % gridCols;
      const destRow = Math.floor(index / gridCols);
      const destX = destCol * boxWidth;
      const destY = destRow * boxHeight;
      
      combinedCtx.drawImage(
        sourceCanvas,
        sourceX, sourceY, boxWidth, boxHeight,
        destX, destY, boxWidth, boxHeight
      );
      
      index++;
    });
    
    return combinedCanvas;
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

    const processFrame = async () => {
      if (!processingRef.current) return;

      const video = videoRef.current;
      const canvas = canvasRef.current;
      const displayCanvas = displayCanvasRef.current;
      const ctx = canvas?.getContext("2d");
      const displayCtx = displayCanvas?.getContext("2d");

      if (!ctx || !displayCtx || !video || video.paused || video.ended) return;

      try {
        // Set canvas size to match video
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        displayCanvas.width = video.videoWidth;
        displayCanvas.height = video.videoHeight;

        // Draw current frame on both canvases
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        displayCtx.drawImage(video, 0, 0, displayCanvas.width, displayCanvas.height);
        
        // Draw grid overlay on display canvas
        drawGridOverlay(displayCtx, displayCanvas);

        // Crop selected grid boxes for detection (background processing - doesn't affect video)
        let frameData = '';
        if (selectedGridBoxes.size > 0) {
          const croppedCanvas = cropSelectedBoxes(canvas, ctx);
          if (croppedCanvas) {
            frameData = croppedCanvas.toDataURL("image/jpeg", 0.8);
            // Set detection active and track which boxes are being processed
            setDetectionActive(true);
            setLastDetectionBoxes(new Set(selectedGridBoxes));
          }
        } else {
          // Fallback to full frame if no boxes selected
          frameData = canvas.toDataURL("image/jpeg", 0.8);
          setDetectionActive(false);
          setLastDetectionBoxes(new Set());
        }

        // Send to backend for detection with current stats (background processing - no display interference)
        if (!isProcessing) {
          setIsProcessing(true);

          try {
            const result = await api.detectFrame(frameData, {
              current_density: currentDensity,
              max_density: maxDensity,
              avg_density: avgDensity,
              fps: fps,
              risk_level: riskLevel,
              selected_boxes_count: selectedGridBoxes.size,
              total_boxes: gridDimensions.rows * gridDimensions.cols,
              is_cropped: selectedGridBoxes.size > 0,
            });

            if (result.status === "success") {
              const newDensity = result.density || 0;
              const newCount = result.crowd_count || 0;

              // Use stabilized detection
              const stableCountResult = stabilizeDetection(newCount);
              
              // Calculate correct density: people count / monitoring area
              const correctDensity = monitoringArea > 0 ? stableCountResult / monitoringArea : 0;
              const stableDensity = correctDensity;

              // Update current stats with stabilized values
              setCurrentDensity(stableDensity);
              setCurrentCount(stableCountResult);

              // Use correct density for zone calculation
              const peoplePerSquareMeter = stableDensity;

              // Determine risk level using density per square meter thresholds
              let newRiskLevel: "safe" | "warning" | "danger" = "safe";
              if (peoplePerSquareMeter > 4) {
                newRiskLevel = "danger";
              } else if (peoplePerSquareMeter > 2) {
                newRiskLevel = "warning";
              }
              setRiskLevel(newRiskLevel);

              
              // Update max and average with stabilized values
              setMaxDensity((prev) => Math.max(prev, stableDensity));
              setAvgDensity((prev) => (prev + stableDensity) / 2);

              // Display annotated frame with detection boxes
              if (result.annotated_frame) {
                // Update global camera context with latest frame
                updateCameraFrame(cameraId, `data:image/jpeg;base64,${result.annotated_frame}`);
                
                const img = new Image();
                img.onload = () => {
                  if (displayCtx) {
                    displayCtx.fillStyle = "black";
                    displayCtx.fillRect(0, 0, displayCanvas.width, displayCanvas.height);
                    displayCtx.drawImage(img, 0, 0, displayCanvas.width, displayCanvas.height);
                    // Draw grid overlay on top of annotated frame
                    drawGridOverlay(displayCtx, displayCanvas);
                  }

                  // Render heatmap on right panel synchronously
                  const heatmapCanvas = heatmapCanvasRef.current;
                  if (heatmapCanvas) {
                    const heatmapCtx = heatmapCanvas.getContext('2d');
                    if (heatmapCtx) {
                      heatmapCanvas.width = displayCanvas.width;
                      heatmapCanvas.height = displayCanvas.height;

                      // Clear with black background
                      heatmapCtx.fillStyle = "black";
                      heatmapCtx.fillRect(0, 0, heatmapCanvas.width, heatmapCanvas.height);

                      // Determine color based on current density
                      let heatmapColor: string;
                      if (currentDensity < safeDensityThreshold) {
                        heatmapColor = 'rgba(34, 197, 94, 0.6)'; // Green for SAFE
                      } else if (currentDensity < warningDensityThreshold) {
                        heatmapColor = 'rgba(234, 179, 8, 0.6)'; // Yellow for WARNING
                      } else {
                        heatmapColor = 'rgba(239, 68, 68, 0.6)'; // Red for DANGER
                      }

                      // If person detection data is available, render people at their positions
                      if (result.person_points && Array.isArray(result.person_points) && result.person_points.length > 0) {
                        result.person_points.forEach((point: any) => {
                          // Draw heatmap circle at person's position
                          const x = point.x || point.x_center || 0;
                          const y = point.y || point.y_center || 0;
                          const radius = point.radius || 30;

                          // Create gradient for heatmap effect
                          const gradient = heatmapCtx.createRadialGradient(x, y, 0, x, y, radius);
                          gradient.addColorStop(0, heatmapColor.replace('0.6', '0.8'));
                          gradient.addColorStop(0.5, heatmapColor.replace('0.6', '0.4'));
                          gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

                          heatmapCtx.fillStyle = gradient;
                          heatmapCtx.beginPath();
                          heatmapCtx.arc(x, y, radius, 0, Math.PI * 2);
                          heatmapCtx.fill();
                        });
                      } else if (result.heatmap_data) {
                        // Fallback to backend heatmap if no person points
                        // Update global camera context with heatmap
                        updateCameraHeatmap(cameraId, `data:image/jpeg;base64,${result.heatmap_data}`);
                        
                        const heatmapImg = new Image();
                        heatmapImg.onload = () => {
                          heatmapCtx.drawImage(heatmapImg, 0, 0, heatmapCanvas.width, heatmapCanvas.height);
                        };
                        heatmapImg.src = `data:image/jpeg;base64,${result.heatmap_data}`;
                      } else {
                        // Show density info when no detection data
                        heatmapCtx.fillStyle = "rgba(255, 255, 255, 0.5)";
                        heatmapCtx.font = "14px sans-serif";
                        heatmapCtx.textAlign = "center";
                        heatmapCtx.fillText(`Density: ${currentDensity.toFixed(2)} p/m² | People: ${currentCount}`, heatmapCanvas.width / 2, heatmapCanvas.height / 2);
                      }

                      // Add density level indicator
                      const densityLevel = currentDensity < safeDensityThreshold ? 'SAFE' :
                                         currentDensity < warningDensityThreshold ? 'WARNING' : 'DANGER';
                      const indicatorColor = currentDensity < safeDensityThreshold ? '#22c55e' :
                                           currentDensity < warningDensityThreshold ? '#eab308' : '#ef4444';

                      heatmapCtx.fillStyle = "rgba(0, 0, 0, 0.7)";
                      heatmapCtx.fillRect(10, 10, 200, 50);
                      heatmapCtx.fillStyle = indicatorColor;
                      heatmapCtx.font = "bold 16px sans-serif";
                      heatmapCtx.textAlign = "left";
                      heatmapCtx.fillText(densityLevel, 20, 35);
                      heatmapCtx.fillStyle = "white";
                      heatmapCtx.font = "12px sans-serif";
                      heatmapCtx.fillText(`${currentDensity.toFixed(2)} p/m²`, 20, 50);
                    }
                  }
                };
                img.onerror = () => {
                  // Fallback: show raw video frame with grid
                  displayCtx.drawImage(video, 0, 0, displayCanvas.width, displayCanvas.height);
                  drawGridOverlay(displayCtx, displayCanvas);
                };
                img.src = `data:image/jpeg;base64,${result.annotated_frame}`;
              }
            }
          } catch (fetchErr) {
            console.error("Error calling detectFrame:", fetchErr);
          }

          setIsProcessing(false);
          setDetectionActive(false); // Reset detection status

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

      // Process next frame at ~30fps for smoother video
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
      <CardContent className="p-4">
        {/* Two Panel Display - Vertical Layout */}
        <div className="grid grid-cols-1 gap-4">
          {/* TOP PANEL: Original CCTV Feed with Bounding Boxes */}
          <div className="relative bg-black rounded-lg overflow-hidden aspect-video">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-contain"
            />
            <canvas ref={canvasRef} className="hidden" />
            <canvas ref={displayCanvasRef} className="hidden" />

            <div className="absolute top-2 left-2 bg-black/70 px-2 py-1 rounded text-white text-xs font-medium">
              CCTV Feed
            </div>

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

          {/* BOTTOM PANEL: Thermal Heatmap */}
          <div className="relative bg-black rounded-lg overflow-hidden aspect-video">
            <canvas ref={heatmapCanvasRef} className="w-full h-full" />

            <div className="absolute top-2 left-2 bg-black/70 px-2 py-1 rounded text-white text-xs font-medium">
              Thermal Heatmap
            </div>

            {!isCameraActive && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/80">
                <div className="text-center">
                  <AlertCircle className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                  <p className="text-gray-300">Heatmap not active</p>
                  <p className="text-sm text-gray-400">
                    Start camera to enable heatmap
                  </p>
                </div>
              </div>
            )}
          </div>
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

              </CardContent>
    </Card>
  );
};

export default CameraMonitorBlock;
