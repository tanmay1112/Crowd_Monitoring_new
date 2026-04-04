import { Brain, FileText, BookOpen, ExternalLink } from "lucide-react";

const ResourcesSection = () => {
  const resources = [
    {
      icon: Brain,
      title: "Trained Detection Model",
      description:
        "Explore our YOLOv8-based detection system and time-series forecasting model. Learn about the architecture, training process, and performance metrics.",
      buttonText: "View Model Details",
      gradient: "from-primary to-accent",
    },
    {
      icon: FileText,
      title: "Research & Methodology",
      description:
        "Access our comprehensive research paper detailing the system design, algorithms, experimental results, and stampede risk prediction approach.",
      buttonText: "Read Paper",
      gradient: "from-accent to-primary",
    },
    {
      icon: BookOpen,
      title: "Project Report",
      description:
        "Download the complete project documentation including system design, implementation details, testing results, and deployment guidelines.",
      buttonText: "Download Report",
      gradient: "from-warning to-primary",
    },
  ];

  return (
    <section id="resources" className="py-24 px-6 lg:px-8 bg-background">
      <div className="max-w-7xl mx-auto">
        {/* Section Header */}
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-display font-bold mb-4">
            Project <span className="gradient-text">Resources</span> & Research
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Explore our technical documentation and research materials
          </p>
        </div>

        {/* Resources Grid */}
        <div className="grid md:grid-cols-3 gap-6 lg:gap-8">
          {resources.map((resource, index) => (
            <div
              key={index}
              className="glass-panel p-8 flex flex-col h-full group hover:border-primary/50 transition-all duration-300"
            >
              {/* Icon */}
              <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${resource.gradient} flex items-center justify-center mb-6 opacity-80 group-hover:opacity-100 group-hover:scale-110 transition-all duration-300`}>
                <resource.icon className="w-7 h-7 text-primary-foreground" />
              </div>

              {/* Content */}
              <h3 className="font-display font-bold text-xl mb-4 group-hover:text-primary transition-colors">
                {resource.title}
              </h3>
              <p className="text-muted-foreground leading-relaxed text-sm flex-grow mb-6">
                {resource.description}
              </p>

              {/* Button */}
              <button className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-lg font-semibold hover:bg-primary/90 transition-all duration-200 group/btn">
                {resource.buttonText}
                <ExternalLink className="w-4 h-4 group-hover/btn:translate-x-1 transition-transform" />
              </button>
            </div>
          ))}
        </div>

        {/* Bottom accent */}
        <div className="mt-16 text-center">
          <p className="text-sm text-muted-foreground">
            All resources are available for academic and research purposes
          </p>
        </div>
      </div>
    </section>
  );
};

export default ResourcesSection;
