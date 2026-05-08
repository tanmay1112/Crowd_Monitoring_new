import React, { useEffect, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertCircle, Plus, Minus } from "lucide-react";
import api from "@/lib/api";
import { CameraMonitorBlock } from "./CameraMonitorBlock";
import { HeatmapVisualization } from "./HeatmapVisualization";

interface CameraSlot {
  id: string;
  cameraId: string;
  cameraLabel: string;
}

interface Stats {
  density: number;
  count: number;
  maxDensity?: number;
  avgDensity?: number;
  safeDensityThreshold?: number;
  warningDensityThreshold?: number;
  dangerDensityThreshold?: number;
}

export const MonitorDashboard: React.FC = () => {
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cameras, setCameras] = useState<{ deviceId: string; label: string }[]>([]);
  
  // Multi-camera state
  const [numCameras, setNumCameras] = useState(1);
  const [cameraSlots, setCameraSlots] = useState<CameraSlot[]>([]);
  const [cameraStats, setCameraStats] = useState<Record<string, Stats>>({});
  
  // Area and danger detection state
  const [totalCoverageArea, setTotalCoverageArea] = useState<number>(300); // Total camera coverage area in m²
  const [monitoringArea, setMonitoringArea] = useState<number>(100); // Specific monitoring area for crowd detection in m²
  const [selectedGridBoxes, setSelectedGridBoxes] = useState<Set<string>>(new Set()); // Selected 1m² grid boxes
  const [gridDimensions, setGridDimensions] = useState<{ rows: number; cols: number }>({ rows: 15, cols: 20 }); // Grid layout
  const [pixelDensity, setPixelDensity] = useState<number>(1); // pixels per square meter
  const [dangerStatus, setDangerStatus] = useState<'safe' | 'warning' | 'danger'>('safe');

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
          const cameraList = videoInputs.map((device) => ({
            deviceId: device.deviceId,
            label: device.label || `Camera`,
          }));
          setCameras(cameraList);
          console.log(`📷 Found ${videoInputs.length} camera(s)`);

          // Initialize with first camera
          setNumCameras(Math.min(1, videoInputs.length));
        }
      } catch (err) {
        console.error("Error enumerating cameras:", err);
      }
    };

    getCameras();
  }, []);

  // Handle number of cameras change
  useEffect(() => {
    const slots: CameraSlot[] = [];
    for (let i = 0; i < numCameras; i++) {
      const camera = cameras[i] || cameras[0];
      if (camera) {
        slots.push({
          id: `camera-${i}`,
          cameraId: camera.deviceId,
          cameraLabel: camera.label,
        });
      }
    }
    setCameraSlots(slots);
  }, [numCameras, cameras]);

  const addCamera = () => {
    if (numCameras < cameras.length) {
      setNumCameras(numCameras + 1);
    }
  };

  const removeCamera = () => {
    if (numCameras > 1) {
      setNumCameras(numCameras - 1);
    }
  };

  const handleStatsUpdate = (cameraId: string, stats: any) => {
    setCameraStats((prev) => ({
      ...prev,
      [cameraId]: stats,
    }));
    
    // Calculate danger status based on density and area
    calculateDangerStatus(stats);
  };

  // Calculate grid dimensions and pixel density
  useEffect(() => {
    const totalPixels = 307200; // Standard video resolution (640x480)
    const density = totalPixels / totalCoverageArea;
    setPixelDensity(density);
    
    // Calculate grid dimensions (each box = 1m²)
    // For a more rectangular grid, calculate optimal rows and columns
    const sqrtArea = Math.sqrt(totalCoverageArea);
    const aspectRatio = 4/3; // Standard video aspect ratio
    const cols = Math.round(sqrtArea * Math.sqrt(aspectRatio));
    const rows = Math.round(totalCoverageArea / cols);
    
    setGridDimensions({ rows, cols });
    
    // Update monitoring area based on selected boxes
    setMonitoringArea(selectedGridBoxes.size);
    
    // Recalculate danger status for all cameras when area changes
    Object.values(cameraStats).forEach(stats => {
      calculateDangerStatus(stats);
    });
  }, [totalCoverageArea, selectedGridBoxes, cameraStats]);

  // Grid box selection handlers
  const handleGridBoxClick = (row: number, col: number) => {
    const boxId = `${row}-${col}`;
    const newSelected = new Set(selectedGridBoxes);
    
    if (newSelected.has(boxId)) {
      newSelected.delete(boxId);
    } else {
      newSelected.add(boxId);
    }
    
    setSelectedGridBoxes(newSelected);
    setMonitoringArea(newSelected.size);
  };

  const clearGridSelection = () => {
    setSelectedGridBoxes(new Set());
    setMonitoringArea(0);
  };

  // Danger detection logic
  const calculateDangerStatus = (stats: Stats) => {
    if (!stats || !stats.density || monitoringArea === 0) return;
    
    // The density from backend now represents people detected in the selected areas only
    // Since we're sending cropped areas, stats.density is already the count of people in selected boxes
    const peopleInSelectedArea = stats.density;
    const peoplePerSquareMeter = peopleInSelectedArea / monitoringArea;
    
    // Danger thresholds based on people per square meter
    // Safe: < 2 people/m², Warning: 2-4 people/m², Danger: > 4 people/m²
    if (peoplePerSquareMeter < 2) {
      setDangerStatus('safe');
    } else if (peoplePerSquareMeter < 4) {
      setDangerStatus('warning');
    } else {
      setDangerStatus('danger');
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto p-6 space-y-6">
      {/* Error Messages */}
      {error && (
        <Alert className="bg-red-50 border-red-200">
          <AlertCircle className="h-4 w-4 text-red-600" />
          <AlertDescription className="text-red-800">{error}</AlertDescription>
        </Alert>
      )}

      {/* Camera Count Selector */}
      <Card>
        <CardHeader>
          <CardTitle>Create Monitoring Grid</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                📹 Number of Cameras
              </label>
              <div className="flex items-center gap-4">
                <input
                  type="number"
                  min="1"
                  max={cameras.length}
                  value={numCameras}
                  onChange={(e) => setNumCameras(Math.min(cameras.length, Math.max(1, parseInt(e.target.value) || 1)))}
                  className="w-24 px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-teal-500"
                />
                <div className="flex gap-2">
                  <Button onClick={addCamera} disabled={numCameras >= cameras.length} size="sm">
                    <Plus className="w-4 h-4" /> Add
                  </Button>
                  <Button onClick={removeCamera} disabled={numCameras <= 1} size="sm" variant="destructive">
                    <Minus className="w-4 h-4" /> Remove
                  </Button>
                </div>
              </div>
              <p className="text-xs text-gray-600 mt-2">
                Available cameras: {cameras.length} | Selected to display: {numCameras}
              </p>
            </div>
          </div>
          
          {/* Total Coverage Area Input */}
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <Label htmlFor="total-coverage-input" className="block text-sm font-medium text-gray-700 mb-2">
                📍 Total Camera Coverage Area (m²)
              </Label>
              <div className="flex items-center gap-4">
                <Input
                  id="total-coverage-input"
                  type="text"
                  min="1"
                  max="10000"
                  value={totalCoverageArea}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value === '' || /^\d+$/.test(value)) {
                      const numValue = parseInt(value);
                      if (value === '' || (!isNaN(numValue) && numValue >= 1 && numValue <= 10000)) {
                        setTotalCoverageArea(value === '' ? 1 : numValue);
                      }
                    }
                  }}
                  onBlur={(e) => {
                    const value = e.target.value;
                    const numValue = parseInt(value);
                    if (isNaN(numValue) || numValue < 1) {
                      setTotalCoverageArea(1);
                    } else if (numValue > 10000) {
                      setTotalCoverageArea(10000);
                    }
                  }}
                  className="w-32"
                />
                <div className="text-sm text-gray-600">
                  <span className="font-medium">Pixel Density:</span> {pixelDensity.toFixed(2)} px/m²
                </div>
              </div>
              <p className="text-xs text-gray-600 mt-2">
                Enter the total ground surface area covered by the camera in square meters
              </p>
            </div>
          </div>
          
          {/* Grid Selection Area */}
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <Label className="block text-sm font-medium text-gray-700 mb-2">
                🎯 Grid Selection Area (Click boxes to select monitoring area)
              </Label>
              <div className="border-2 border-gray-300 rounded-lg p-4 bg-gray-50">
                <div className="mb-3 flex justify-between items-center">
                  <div className="text-sm text-gray-600">
                    <span className="font-medium">Grid: {gridDimensions.rows}×{gridDimensions.cols}</span>
                    <span className="ml-4">Selected: {selectedGridBoxes.size} boxes ({monitoringArea}m²)</span>
                  </div>
                  <Button onClick={clearGridSelection} size="sm" variant="outline">
                    Clear Selection
                  </Button>
                </div>
                
                {/* Interactive Grid */}
                <div className="grid gap-1" style={{
                  gridTemplateColumns: `repeat(${gridDimensions.cols}, minmax(0, 1fr))`,
                  maxWidth: '400px',
                  margin: '0 auto'
                }}>
                  {Array.from({ length: gridDimensions.rows }, (_, row) =>
                    Array.from({ length: gridDimensions.cols }, (_, col) => {
                      const boxId = `${row}-${col}`;
                      const isSelected = selectedGridBoxes.has(boxId);
                      return (
                        <div
                          key={boxId}
                          onClick={() => handleGridBoxClick(row, col)}
                          className={`aspect-square border cursor-pointer transition-all ${
                            isSelected
                              ? 'bg-blue-500 border-blue-600 hover:bg-blue-600'
                              : 'bg-white border-gray-300 hover:bg-gray-100'
                          }`}
                          style={{ minHeight: '20px' }}
                          title={`Box ${boxId} (${isSelected ? 'Selected' : 'Click to select'})`}
                        />
                      );
                    })
                  )}
                </div>
                
                <p className="text-xs text-gray-600 mt-3 text-center">
                  Each box represents 1m². Click to select/deselect boxes for monitoring
                </p>
              </div>
            </div>
          </div>
          
          {/* Detection Status Display */}
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <Label className="block text-sm font-medium text-gray-700 mb-2">
                ⚠️ Detection Status
              </Label>
              <div className={`px-4 py-2 rounded-md font-medium ${
                selectedGridBoxes.size === 0 ? 'bg-gray-100 text-gray-800 border border-gray-200' :
                dangerStatus === 'safe' ? 'bg-green-100 text-green-800 border border-green-200' :
                dangerStatus === 'warning' ? 'bg-yellow-100 text-yellow-800 border border-yellow-200' :
                'bg-red-100 text-red-800 border border-red-200'
              }`}>
                <div className="flex justify-between items-center">
                  <span>
                    {selectedGridBoxes.size === 0 ? '⏸️ No Area Selected' :
                     dangerStatus === 'safe' ? '✅ Safe' :
                     dangerStatus === 'warning' ? '⚠️ Warning' : '🚨 Danger'}
                  </span>
                  <span className="text-sm">
                    {selectedGridBoxes.size === 0 ? 'Select grid boxes to monitor' :
                     Object.values(cameraStats)[0]?.density ? 
                      `${Object.values(cameraStats)[0].density} people in ${monitoringArea}m² (${(Object.values(cameraStats)[0].density / monitoringArea).toFixed(2)} people/m²)` : 
                      'No data'
                    }
                  </span>
                </div>
              </div>
              <p className="text-xs text-gray-600 mt-2">
                {selectedGridBoxes.size === 0 ? 
                  'Click grid boxes to select monitoring areas for detection' :
                  `Monitoring ${monitoringArea}m² (${selectedGridBoxes.size} boxes) | Thresholds: Safe <2/m², Warning 2-4/m², Danger >4/m²`
                }
              </p>
            </div>
          </div>

          {/* Debug Information Panel */}
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <Label className="block text-sm font-medium text-gray-700 mb-2">
                🔍 Detection Processing Info
              </Label>
              <div className="bg-gray-900 text-green-400 p-3 rounded-md font-mono text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-gray-400">Total Coverage:</span> {totalCoverageArea}m²
                  </div>
                  <div>
                    <span className="text-gray-400">Grid Size:</span> {gridDimensions.rows}×{gridDimensions.cols}
                  </div>
                  <div>
                    <span className="text-gray-400">Selected Boxes:</span> {selectedGridBoxes.size}
                  </div>
                  <div>
                    <span className="text-gray-400">Monitoring Area:</span> {monitoringArea}m²
                  </div>
                  <div>
                    <span className="text-gray-400">Processing Mode:</span> {selectedGridBoxes.size > 0 ? 'SELECTIVE' : 'FULL FRAME'}
                  </div>
                  <div>
                    <span className="text-gray-400">Crop Status:</span> {selectedGridBoxes.size > 0 ? 'CROPPED' : 'NOT CROPPED'}
                  </div>
                </div>
                {selectedGridBoxes.size > 0 && (
                  <div className="mt-2 pt-2 border-t border-gray-700">
                    <div className="text-yellow-400">
                      📡 Only selected {selectedGridBoxes.size} boxes are being processed for detection
                    </div>
                    <div className="text-blue-400">
                      🎯 Each selected box = 1m² area being analyzed
                    </div>
                    {Object.values(cameraStats)[0]?.density && (
                      <div className="text-green-400">
                        🧮 Density Formula: {Object.values(cameraStats)[0].density} people ÷ {monitoringArea}m² = {(Object.values(cameraStats)[0].density / monitoringArea).toFixed(2)} people/m²
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Camera Feed Grid */}
      {isConnected && cameraSlots.length > 0 && (
        <div>
          <h2 className="text-2xl font-bold mb-4">Live Camera Feeds</h2>
          <div className={`grid gap-6 ${
            cameraSlots.length === 1 ? "grid-cols-1" :
            cameraSlots.length === 2 ? "grid-cols-1 lg:grid-cols-2" :
            "grid-cols-1 lg:grid-cols-3"
          }`}>
            {cameraSlots.map((slot) => (
              <CameraMonitorBlock
                key={slot.id}
                cameraId={slot.cameraId}
                cameraLabel={slot.cameraLabel}
                cameraIndex={parseInt(slot.id.split("-")[1])}
                cameras={cameras}
                totalCoverageArea={totalCoverageArea}
                monitoringArea={monitoringArea}
                selectedGridBoxes={selectedGridBoxes}
                gridDimensions={gridDimensions}
                dangerStatus={dangerStatus}
                onStatsUpdate={(stats) => handleStatsUpdate(slot.id, stats)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Heatmap Section */}
      {isConnected && cameraSlots.length > 0 && (
        <div>
          <h2 className="text-2xl font-bold mb-4">Crowd Density Heatmaps</h2>
          <div className={`grid gap-6 ${
            cameraSlots.length === 1 ? "grid-cols-1" :
            cameraSlots.length === 2 ? "grid-cols-1 lg:grid-cols-2" :
            "grid-cols-1 lg:grid-cols-3"
          }`}>
            {cameraSlots.map((slot, index) => (
              <HeatmapVisualization
                key={`heatmap-${slot.id}`}
                cameraIndex={index}
                cameraLabel={slot.cameraLabel}
                density={cameraStats[slot.id]?.density || 0}
                maxDensity={8}
                safeDensityThreshold={cameraStats[slot.id]?.safeDensityThreshold || 4}
                warningDensityThreshold={cameraStats[slot.id]?.warningDensityThreshold || 8}
                dangerDensityThreshold={cameraStats[slot.id]?.dangerDensityThreshold || 12}
              />
            ))}
          </div>
        </div>
      )}

      {/* Instructions */}
      {!isConnected && (
        <Card className="border-blue-200 bg-blue-50">
          <CardHeader>
            <CardTitle className="text-blue-900">ℹ️ Getting Started</CardTitle>
          </CardHeader>
          <CardContent className="text-blue-800 space-y-2">
            <p>1. Make sure the backend Flask server is running (python api.py in _backend/)</p>
            <p>2. Select the number of cameras you want to monitor</p>
            <p>3. Each camera feed will show live video with AI detection overlays</p>
            <p>4. Heatmaps below show crowd density for each area (Green: Safe, Yellow: Warning, Red: Danger)</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default MonitorDashboard;
