import { Video, AlertTriangle, TrendingUp, Users, ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";

const DashboardSection = () => {
  const navigate = useNavigate();

  return (
    <section id="dashboard" className="min-h-screen py-20 px-6 lg:px-8 bg-background">
      <div className="max-w-7xl mx-auto">
        {/* Section Header */}
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-display font-bold mb-4">
            Live <span className="gradient-text">Monitoring System</span>
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Upload your crowd footage and get real-time analysis with AI-powered risk assessment
          </p>
        </div>

        {/* Main Feature Cards */}
        <div className="grid md:grid-cols-3 gap-6 mb-12">
          {/* Card 1: Video Analysis */}
          <div className="glass-panel p-6 rounded-xl hover:border-primary/50 transition-all cursor-pointer group">
            <div className="w-12 h-12 rounded-lg bg-primary/20 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Video className="w-6 h-6 text-primary" />
            </div>
            <h3 className="font-display font-semibold text-lg mb-2">Video Detection</h3>
            <p className="text-sm text-muted-foreground">
              Upload video footage for YOLO-based crowd detection and frame-by-frame analysis
            </p>
          </div>

          {/* Card 2: Density Analysis */}
          <div className="glass-panel p-6 rounded-xl hover:border-primary/50 transition-all cursor-pointer group">
            <div className="w-12 h-12 rounded-lg bg-primary/20 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Users className="w-6 h-6 text-primary" />
            </div>
            <h3 className="font-display font-semibold text-lg mb-2">Density Metrics</h3>
            <p className="text-sm text-muted-foreground">
              Real-time crowd density calculation with statistics and risk level assessment
            </p>
          </div>

          {/* Card 3: Forecasting */}
          <div className="glass-panel p-6 rounded-xl hover:border-primary/50 transition-all cursor-pointer group">
            <div className="w-12 h-12 rounded-lg bg-primary/20 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <TrendingUp className="w-6 h-6 text-primary" />
            </div>
            <h3 className="font-display font-semibold text-lg mb-2">Predictive Forecasting</h3>
            <p className="text-sm text-muted-foreground">
              ARIMA/LSTM-based predictions for future crowd density trends
            </p>
          </div>
        </div>

        {/* Key Alerts Section */}
        <div className="grid md:grid-cols-2 gap-6 mb-12">
          {/* Alert Features */}
          <div className="glass-panel p-8 rounded-xl">
            <div className="flex items-center gap-3 mb-6">
              <AlertTriangle className="w-6 h-6 text-primary" />
              <h3 className="font-display font-semibold text-lg">Intelligent Alerts</h3>
            </div>
            <ul className="space-y-3">
              <li className="flex items-start gap-3">
                <span className="text-primary font-bold">✓</span>
                <span className="text-sm text-muted-foreground">Real-time risk level indicators</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="text-primary font-bold">✓</span>
                <span className="text-sm text-muted-foreground">Customizable danger thresholds</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="text-primary font-bold">✓</span>
                <span className="text-sm text-muted-foreground">Predictive warnings before incidents</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="text-primary font-bold">✓</span>
                <span className="text-sm text-muted-foreground">Historical trend analysis</span>
              </li>
            </ul>
          </div>

          {/* Getting Started */}
          <div className="glass-panel p-8 rounded-xl flex flex-col justify-between">
            <div>
              <h3 className="font-display font-semibold text-lg mb-4">Start Monitoring Now</h3>
              <p className="text-muted-foreground text-sm mb-6">
                Ready to analyze crowd footage? Upload your video to the monitoring dashboard and get instant insights with our AI-powered analysis system.
              </p>
            </div>
            <Button
              onClick={() => navigate("/monitor")}
              className="w-full flex items-center justify-center gap-2"
              size="lg"
            >
              Go to Monitor Dashboard
              <ArrowRight className="w-5 h-5" />
            </Button>
          </div>
        </div>

        {/* Feature Highlights */}
        <div className="glass-panel p-8 rounded-xl">
          <h3 className="font-display font-semibold text-lg mb-6">System Capabilities</h3>
          <div className="grid md:grid-cols-4 gap-4 text-sm">
            <div className="text-center">
              <div className="text-2xl font-bold text-primary mb-2">Real-time</div>
              <p className="text-muted-foreground">Instant detection & analysis</p>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-primary mb-2">Accurate</div>
              <p className="text-muted-foreground">YOLOv8 detection models</p>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-primary mb-2">Predictive</div>
              <p className="text-muted-foreground">LSTM/ARIMA forecasting</p>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-primary mb-2">Proactive</div>
              <p className="text-muted-foreground">Alert generation</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default DashboardSection;
