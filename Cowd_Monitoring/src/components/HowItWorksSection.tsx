import { Video, BarChart3, Bell } from "lucide-react";

const HowItWorksSection = () => {
  const steps = [
    {
      icon: Video,
      title: "YOLOv8 People Detection",
      description:
        "Advanced computer vision processes live CCTV feeds to detect and count individuals in real-time. Our system continuously monitors crowd movement and density across multiple camera sources, providing instant visibility into crowd dynamics.",
      gradient: "from-primary/20 to-accent/20",
    },
    {
      icon: BarChart3,
      title: "Time-Series Prediction",
      description:
        "Machine learning algorithms analyze current trends and historical patterns to forecast crowd density in the next 5-15 minutes. Our predictive models use regression techniques to identify overcrowding risks before they become critical.",
      gradient: "from-warning/20 to-primary/20",
    },
    {
      icon: Bell,
      title: "Smart Risk Alerts",
      description:
        "Dynamic threshold-based alerts notify authorities when crowd density approaches dangerous levels. Our multi-tier warning system (Green/Yellow/Red) enables proactive crowd management and stampede prevention.",
      gradient: "from-destructive/20 to-warning/20",
    },
  ];

  return (
    <section id="how-it-works" className="py-24 px-6 lg:px-8 bg-secondary/30">
      <div className="max-w-7xl mx-auto">
        {/* Section Header */}
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-display font-bold mb-4">
            How <span className="gradient-text">CrowdSense</span> Works
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Powered by Computer Vision and Machine Learning
          </p>
        </div>

        {/* Cards Grid */}
        <div className="grid md:grid-cols-3 gap-6 lg:gap-8">
          {steps.map((step, index) => (
            <div
              key={index}
              className="group glass-panel p-8 hover:border-primary/50 transition-all duration-300"
              style={{ animationDelay: `${index * 0.1}s` }}
            >
              {/* Icon */}
              <div className={`w-16 h-16 rounded-xl bg-gradient-to-br ${step.gradient} flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300`}>
                <step.icon className="w-8 h-8 text-primary" />
              </div>

              {/* Content */}
              <h3 className="font-display font-bold text-xl mb-4 group-hover:text-primary transition-colors">
                {step.title}
              </h3>
              <p className="text-muted-foreground leading-relaxed text-sm">
                {step.description}
              </p>

              {/* Step indicator */}
              <div className="mt-6 pt-6 border-t border-border/50">
                <span className="text-xs font-medium text-primary uppercase tracking-wider">
                  Step {index + 1}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Connecting line (desktop) */}
        <div className="hidden md:flex justify-center mt-12">
          <div className="flex items-center gap-4">
            <div className="w-3 h-3 rounded-full bg-primary glow-primary" />
            <div className="w-32 h-0.5 bg-gradient-to-r from-primary to-warning" />
            <div className="w-3 h-3 rounded-full bg-warning glow-warning" />
            <div className="w-32 h-0.5 bg-gradient-to-r from-warning to-destructive" />
            <div className="w-3 h-3 rounded-full bg-destructive glow-destructive" />
          </div>
        </div>
      </div>
    </section>
  );
};

export default HowItWorksSection;
