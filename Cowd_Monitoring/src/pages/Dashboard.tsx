import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Users, Activity, AlertTriangle, Camera, Play, Clock } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useCameraContext } from "@/contexts/CameraContext";
import { memo } from "react";

interface CameraCardProps {
  camera: {
    cameraId: string;
    cameraName: string;
    streamStatus: 'idle' | 'connecting' | 'active' | 'error';
    latestAnnotatedFrame: string | null;
    crowdCount: number;
    density: number;
    riskLevel: 'safe' | 'warning' | 'danger';
    fps: number;
    timestamp: number;
  };
  onOpenCamera: () => void;
}

const CameraCard = memo(({ camera, onOpenCamera }: CameraCardProps) => {
  const formatLastUpdated = (timestamp: number) => {
    const seconds = Math.floor((Date.now() - timestamp) / 1000);
    if (seconds < 60) return `${seconds}s ago`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    return `${Math.floor(seconds / 3600)}h ago`;
  };

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg">{camera.cameraName}</CardTitle>
            <p className="text-sm text-muted-foreground">{camera.cameraId}</p>
          </div>
          <div className="flex items-center gap-1 bg-red-600 px-2 py-1 rounded text-white text-xs">
            <div className="w-2 h-2 bg-white rounded-full animate-pulse" />
            LIVE
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Video Feed Preview */}
        <div className="relative aspect-video bg-black rounded-lg overflow-hidden">
          {camera.latestAnnotatedFrame ? (
            <img 
              src={camera.latestAnnotatedFrame} 
              alt={`${camera.cameraName} feed`}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <Camera className="w-12 h-12 text-gray-600" />
            </div>
          )}
        </div>

        {/* Camera Stats */}
        <div className="grid grid-cols-2 gap-3">
          <div className="text-center">
            <div className="flex items-center justify-center gap-1 mb-1">
              <Users className="w-4 h-4 text-primary" />
              <span className="text-lg font-bold">{camera.crowdCount}</span>
            </div>
            <p className="text-xs text-muted-foreground">People</p>
          </div>
          <div className="text-center">
            <div className="flex items-center justify-center gap-1 mb-1">
              <Activity className="w-4 h-4 text-primary" />
              <span className="text-lg font-bold">{camera.density.toFixed(1)}</span>
            </div>
            <p className="text-xs text-muted-foreground">Density</p>
          </div>
          <div className="text-center">
            <div className="text-lg font-bold">{camera.fps}</div>
            <p className="text-xs text-muted-foreground">FPS</p>
          </div>
          <div className="text-center">
            <Badge 
              variant={camera.riskLevel === 'safe' ? 'default' : camera.riskLevel === 'warning' ? 'secondary' : 'destructive'}
              className={camera.riskLevel === 'safe' ? 'bg-green-500' : camera.riskLevel === 'warning' ? 'bg-yellow-500' : ''}
            >
              {camera.riskLevel.toUpperCase()}
            </Badge>
            <p className="text-xs text-muted-foreground mt-1">Risk Level</p>
          </div>
        </div>

        {/* Last Updated */}
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground flex items-center gap-1">
            <Clock className="w-3 h-3" />
            Last Updated
          </span>
          <span className="font-medium">{formatLastUpdated(camera.timestamp)}</span>
        </div>

        {/* Open Camera Button */}
        <Button 
          onClick={onOpenCamera}
          className="w-full"
          size="sm"
        >
          Open Camera
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </CardContent>
    </Card>
  );
}, (prevProps, nextProps) => {
  // Custom comparison: only re-render if specific props change
  return (
    prevProps.camera.cameraId === nextProps.camera.cameraId &&
    prevProps.camera.cameraName === nextProps.camera.cameraName &&
    prevProps.camera.streamStatus === nextProps.camera.streamStatus &&
    prevProps.camera.latestAnnotatedFrame === nextProps.camera.latestAnnotatedFrame &&
    prevProps.camera.crowdCount === nextProps.camera.crowdCount &&
    prevProps.camera.density === nextProps.camera.density &&
    prevProps.camera.riskLevel === nextProps.camera.riskLevel &&
    prevProps.camera.fps === nextProps.camera.fps &&
    prevProps.camera.timestamp === nextProps.camera.timestamp
  );
});

CameraCard.displayName = 'CameraCard';

const Dashboard = () => {
  const navigate = useNavigate();
  const { cameras } = useCameraContext();

  const cameraList = Object.values(cameras);
  const activeCameras = cameraList.filter(cam => cam.streamStatus === 'active');
  const offlineCameras = cameraList.filter(cam => cam.streamStatus !== 'active');
  
  // Calculate statistics
  const totalCameras = cameraList.length;
  const totalCrowdCount = activeCameras.reduce((sum, cam) => sum + cam.crowdCount, 0);
  const averageDensity = activeCameras.length > 0 
    ? activeCameras.reduce((sum, cam) => sum + cam.density, 0) / activeCameras.length 
    : 0;
  
  // Find highest density camera
  const highestDensityCamera = activeCameras.length > 0
    ? activeCameras.reduce((max, cam) => cam.density > max.density ? cam : max, activeCameras[0])
    : null;
  
  // Count cameras by risk level
  const safeCameras = activeCameras.filter(cam => cam.riskLevel === 'safe').length;
  const warningCameras = activeCameras.filter(cam => cam.riskLevel === 'warning').length;
  const dangerCameras = activeCameras.filter(cam => cam.riskLevel === 'danger').length;

  const handleOpenCamera = () => {
    navigate("/monitor");
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="py-10">
        <div className="max-w-7xl mx-auto px-4 md:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h1 className="text-4xl font-bold mb-2">
              Crowd Monitoring <span className="gradient-text">Dashboard</span>
            </h1>
            <p className="text-muted-foreground">
              Real-time overview of active cameras and crowd statistics
            </p>
          </div>

          {/* Dashboard Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  Total Cameras
                </CardTitle>
                <Camera className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{totalCameras}</div>
                <p className="text-xs text-muted-foreground">
                  {activeCameras.length} active, {offlineCameras.length} offline
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  Total People
                </CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{totalCrowdCount}</div>
                <p className="text-xs text-muted-foreground">
                  across active cameras
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  Average Density
                </CardTitle>
                <Activity className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{averageDensity.toFixed(2)}</div>
                <p className="text-xs text-muted-foreground">
                  people per m²
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  Danger Cameras
                </CardTitle>
                <AlertTriangle className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-red-600">{dangerCameras}</div>
                <p className="text-xs text-muted-foreground">
                  at high risk
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Detailed Summary Section */}
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Camera Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Camera Status */}
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-muted-foreground">Camera Status</h4>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Total Cameras</span>
                      <span className="font-medium">{totalCameras}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Active</span>
                      <span className="font-medium text-green-600">{activeCameras.length}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Offline</span>
                      <span className="font-medium text-gray-600">{offlineCameras.length}</span>
                    </div>
                  </div>
                </div>

                {/* Crowd Statistics */}
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-muted-foreground">Crowd Statistics</h4>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Total People</span>
                      <span className="font-medium">{totalCrowdCount}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Average Density</span>
                      <span className="font-medium">{averageDensity.toFixed(2)} p/m²</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Highest Density</span>
                      <span className="font-medium">
                        {highestDensityCamera ? `${highestDensityCamera.cameraName} (${highestDensityCamera.density.toFixed(2)} p/m²)` : 'N/A'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Risk Distribution */}
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-muted-foreground">Risk Distribution</h4>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Safe</span>
                      <Badge className="bg-green-500">{safeCameras}</Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Warning</span>
                      <Badge className="bg-yellow-500">{warningCameras}</Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Danger</span>
                      <Badge className="bg-red-500">{dangerCameras}</Badge>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Active Camera Grid */}
          {activeCameras.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-6 mb-8 auto-rows-fr" style={{
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))'
            }}>
              {activeCameras.map((camera) => (
                <CameraCard 
                  key={camera.cameraId} 
                  camera={camera} 
                  onOpenCamera={handleOpenCamera}
                />
              ))}
            </div>
          ) : (
            /* Empty State */
            <Card className="mb-8">
              <CardContent className="py-12 text-center">
                <Camera className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-xl font-semibold mb-2">No Active Cameras</h3>
                <p className="text-muted-foreground mb-6">
                  There are currently no cameras running. Start monitoring to see live camera feeds and statistics.
                </p>
                <Button 
                  onClick={() => navigate("/monitor")}
                  size="lg"
                >
                  <Play className="mr-2 h-4 w-4" />
                  Go to Live Camera
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default Dashboard;
