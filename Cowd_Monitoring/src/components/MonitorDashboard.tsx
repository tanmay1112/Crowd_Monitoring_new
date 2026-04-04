import React, { useEffect, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
