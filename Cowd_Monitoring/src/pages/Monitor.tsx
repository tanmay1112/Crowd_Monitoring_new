import Navbar from "@/components/Navbar";
import MonitorDashboard from "@/components/MonitorDashboard";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";

const Monitor = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="py-10">
        <div className="max-w-6xl mx-auto px-4 md:px-6 lg:px-8">
          <div className="mb-6">
            <Button 
              onClick={() => navigate("/dashboard")}
              variant="outline"
              className="gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Dashboard
            </Button>
          </div>
          <div className="text-center mb-10">
            <h1 className="text-4xl font-bold mb-2">
              Crowd Monitoring <span className="gradient-text">Dashboard</span>
            </h1>
            <p className="text-muted-foreground">
              Upload a video to analyze crowd density, detect risks, and get real-time alerts
            </p>
          </div>
          <MonitorDashboard />
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default Monitor;