import { Shield, Zap, Eye, ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";



const HeroSection = () => {
  const navigate = useNavigate();

  const goToDashboard = () => {
    navigate("/dashboard");
  };



  return (

    <section

      className="min-h-screen flex items-center justify-center relative overflow-hidden hero-gradient"

    >

      {/* Animated background elements */}

      <div className="absolute inset-0 overflow-hidden">

        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl animate-float" />

        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-accent/10 rounded-full blur-3xl animate-float" style={{ animationDelay: "2s" }} />

        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary/5 rounded-full blur-3xl" />

        

        {/* Grid overlay */}

        <div 

          className="absolute inset-0 opacity-[0.08]"

          style={{

            backgroundImage: `linear-gradient(hsl(var(--primary)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--primary)) 1px, transparent 1px)`,

            backgroundSize: "50px 50px"

          }}

        />

      </div>



      <div className="relative z-10 max-w-5xl mx-auto px-6 text-center">

        {/* Badge */}

        <div className="inline-flex items-center gap-2 px-4 py-2 glass-panel mb-8 animate-fade-in">

          <div className="w-2 h-2 bg-success rounded-full animate-pulse" />

          <span className="text-sm font-medium text-muted-foreground">AI-Powered Crowd Intelligence</span>

        </div>



        {/* Main Heading */}

        <h1 className="text-4xl md:text-5xl lg:text-7xl font-display font-bold leading-tight mb-6 animate-fade-in" style={{ animationDelay: "0.1s" }}>

          Welcome to{" "}

          <span className="gradient-text">CrowdSense</span>

          <br />

          <span className="text-3xl md:text-4xl lg:text-5xl text-muted-foreground font-semibold">

            Real-Time Crowd Monitoring & Risk Prevention

          </span>

        </h1>



        {/* Subheading */}

        <p className="text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto mb-10 leading-relaxed animate-fade-in" style={{ animationDelay: "0.2s" }}>

          Monitor crowd density in real-time, predict overcrowding trends, and receive instant 

          stampede risk alerts. Leverage AI-powered insights to ensure public safety with 

          live data visualization and intelligent forecasting.

        </p>



        {/* CTA Button */}

        <button

          onClick={goToDashboard}

          className="group inline-flex items-center gap-3 px-8 py-4 bg-primary text-primary-foreground rounded-xl font-display font-bold text-lg hover:bg-primary/90 transition-all duration-300 shadow-2xl glow-primary animate-fade-in"

          style={{ animationDelay: "0.3s" }}

        >

          GO TO DASHBOARD

          <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />

        </button>



        {/* Feature Pills */}

        <div className="flex flex-wrap justify-center gap-4 mt-16 animate-fade-in" style={{ animationDelay: "0.4s" }}>

          <div className="flex items-center gap-2 px-4 py-2 glass-panel">

            <Eye className="w-4 h-4 text-primary" />

            <span className="text-sm text-muted-foreground">Real-Time Detection</span>

          </div>

          <div className="flex items-center gap-2 px-4 py-2 glass-panel">

            <Zap className="w-4 h-4 text-warning" />

            <span className="text-sm text-muted-foreground">Instant Alerts</span>

          </div>

          <div className="flex items-center gap-2 px-4 py-2 glass-panel">

            <Shield className="w-4 h-4 text-success" />

            <span className="text-sm text-muted-foreground">Stampede Prevention</span>

          </div>

        </div>

      </div>

    </section>

  );

};



export default HeroSection;

