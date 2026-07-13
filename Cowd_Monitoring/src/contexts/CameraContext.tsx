import React, { createContext, useContext, useState, useEffect, ReactNode, useMemo, useCallback } from 'react';

interface CameraThresholds {
  safeDensityThreshold: number;
  warningDensityThreshold: number;
  dangerDensityThreshold: number;
}

interface CameraData {
  cameraId: string;
  cameraName: string;
  streamStatus: 'idle' | 'connecting' | 'active' | 'error';
  videoStreamRef: MediaStream | null;
  latestAnnotatedFrame: string | null; // Base64 encoded image
  crowdCount: number;
  density: number;
  riskLevel: 'safe' | 'warning' | 'danger';
  prediction: string; // Crowd prediction (Increasing/Decreasing/Stable)
  heatmap: string | null; // Base64 encoded heatmap
  fps: number;
  timestamp: number;
  thresholds: CameraThresholds;
  avgDensity?: number;
  maxDensity?: number;
}

interface CameraContextType {
  cameras: Record<string, CameraData>;
  updateCamera: (cameraId: string, updates: Partial<CameraData>) => void;
  getCamera: (cameraId: string) => CameraData | null;
  addCamera: (cameraData: CameraData) => void;
  removeCamera: (cameraId: string) => void;
  updateCameraFrame: (cameraId: string, frame: string) => void;
  updateCameraHeatmap: (cameraId: string, heatmap: string) => void;
  updateCameraStats: (cameraId: string, stats: {
    crowdCount: number;
    density: number;
    riskLevel: 'safe' | 'warning' | 'danger';
    fps: number;
    avgDensity?: number;
    maxDensity?: number;
    prediction?: string;
  }) => void;
  setCameraStreamStatus: (cameraId: string, status: 'idle' | 'connecting' | 'active' | 'error') => void;
  setCameraStreamRef: (cameraId: string, stream: MediaStream | null) => void;
}

const CameraContext = createContext<CameraContextType | undefined>(undefined);

export const useCameraContext = () => {
  const context = useContext(CameraContext);
  if (!context) {
    throw new Error('useCameraContext must be used within a CameraProvider');
  }
  return context;
};

export const CameraProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [cameras, setCameras] = useState<Record<string, CameraData>>({});

  // Initialize with default cameras
  useEffect(() => {
    const defaultCameras: Record<string, CameraData> = {
      'CAM001': {
        cameraId: 'CAM001',
        cameraName: 'Main Entrance',
        streamStatus: 'idle',
        videoStreamRef: null,
        latestAnnotatedFrame: null,
        crowdCount: 0,
        density: 0,
        riskLevel: 'safe',
        prediction: 'Stable',
        heatmap: null,
        fps: 0,
        timestamp: Date.now(),
        thresholds: {
          safeDensityThreshold: 4,
          warningDensityThreshold: 8,
          dangerDensityThreshold: 12,
        },
      },
      'CAM002': {
        cameraId: 'CAM002',
        cameraName: 'Hallway A',
        streamStatus: 'idle',
        videoStreamRef: null,
        latestAnnotatedFrame: null,
        crowdCount: 0,
        density: 0,
        riskLevel: 'safe',
        prediction: 'Stable',
        heatmap: null,
        fps: 0,
        timestamp: Date.now(),
        thresholds: {
          safeDensityThreshold: 4,
          warningDensityThreshold: 8,
          dangerDensityThreshold: 12,
        },
      },
      'CAM003': {
        cameraId: 'CAM003',
        cameraName: 'Exit Gate',
        streamStatus: 'idle',
        videoStreamRef: null,
        latestAnnotatedFrame: null,
        crowdCount: 0,
        density: 0,
        riskLevel: 'safe',
        prediction: 'Stable',
        heatmap: null,
        fps: 0,
        timestamp: Date.now(),
        thresholds: {
          safeDensityThreshold: 4,
          warningDensityThreshold: 8,
          dangerDensityThreshold: 12,
        },
      },
      'CAM004': {
        cameraId: 'CAM004',
        cameraName: 'Conference Room',
        streamStatus: 'idle',
        videoStreamRef: null,
        latestAnnotatedFrame: null,
        crowdCount: 0,
        density: 0,
        riskLevel: 'safe',
        prediction: 'Stable',
        heatmap: null,
        fps: 0,
        timestamp: Date.now(),
        thresholds: {
          safeDensityThreshold: 4,
          warningDensityThreshold: 8,
          dangerDensityThreshold: 12,
        },
      },
    };
    setCameras(defaultCameras);
  }, []);

  const updateCamera = useCallback((cameraId: string, updates: Partial<CameraData>) => {
    setCameras(prev => ({
      ...prev,
      [cameraId]: {
        ...prev[cameraId],
        ...updates,
        timestamp: Date.now(),
      },
    }));
  }, []);

  const getCamera = useCallback((cameraId: string): CameraData | null => {
    return cameras[cameraId] || null;
  }, [cameras]);

  const addCamera = useCallback((cameraData: CameraData) => {
    setCameras(prev => ({
      ...prev,
      [cameraData.cameraId]: {
        ...cameraData,
        timestamp: Date.now(),
      },
    }));
  }, []);

  const removeCamera = useCallback((cameraId: string) => {
    setCameras(prev => {
      const newCameras = { ...prev };
      delete newCameras[cameraId];
      return newCameras;
    });
  }, []);

  const updateCameraFrame = useCallback((cameraId: string, frame: string) => {
    updateCamera(cameraId, { latestAnnotatedFrame: frame });
  }, [updateCamera]);

  const updateCameraHeatmap = useCallback((cameraId: string, heatmap: string) => {
    updateCamera(cameraId, { heatmap });
  }, [updateCamera]);

  const updateCameraStats = useCallback((cameraId: string, stats: {
    crowdCount: number;
    density: number;
    riskLevel: 'safe' | 'warning' | 'danger';
    fps: number;
    avgDensity?: number;
    maxDensity?: number;
    prediction?: string;
  }) => {
    updateCamera(cameraId, {
      crowdCount: stats.crowdCount,
      density: stats.density,
      riskLevel: stats.riskLevel,
      fps: stats.fps,
      avgDensity: stats.avgDensity,
      maxDensity: stats.maxDensity,
      prediction: stats.prediction || 'Stable',
    });
  }, [updateCamera]);

  const setCameraStreamStatus = useCallback((cameraId: string, status: 'idle' | 'connecting' | 'active' | 'error') => {
    updateCamera(cameraId, { streamStatus: status });
  }, [updateCamera]);

  const setCameraStreamRef = useCallback((cameraId: string, stream: MediaStream | null) => {
    updateCamera(cameraId, { videoStreamRef: stream });
  }, [updateCamera]);

  const contextValue = useMemo(() => ({
    cameras,
    updateCamera,
    getCamera,
    addCamera,
    removeCamera,
    updateCameraFrame,
    updateCameraHeatmap,
    updateCameraStats,
    setCameraStreamStatus,
    setCameraStreamRef,
  }), [cameras, updateCamera, getCamera, addCamera, removeCamera, updateCameraFrame, updateCameraHeatmap, updateCameraStats, setCameraStreamStatus, setCameraStreamRef]);

  return (
    <CameraContext.Provider value={contextValue}>
      {children}
    </CameraContext.Provider>
  );
};
