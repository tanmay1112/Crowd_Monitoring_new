import { useState, useEffect } from "react";
import { Activity, Menu, X, Sun, Moon } from "lucide-react";
import { useTheme } from "next-themes";
import { useNavigate, useLocation } from "react-router-dom";

const Navbar = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
    }
    setIsMobileMenuOpen(false);
  };

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  const navigateTo = (path: string) => {
    navigate(path);
    setIsMobileMenuOpen(false);
  };

  const isHomePage = location.pathname === "/";

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled
          ? "bg-background/80 backdrop-blur-xl border-b border-border/50 shadow-lg"
          : "bg-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 md:h-20">
          {/* Logo */}
          <div
            className="flex items-center gap-3 cursor-pointer"
            onClick={() => navigateTo("/")}
          >
            <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center glow-primary">
              <Activity className="w-5 h-5 text-primary" />
            </div>
            <span className="font-display font-bold text-lg md:text-xl text-foreground">
              CrowdSense
            </span>
          </div>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-6">
            {isHomePage ? (
              <>
                <button
                  onClick={() => scrollToSection("hero")}
                  className="text-muted-foreground hover:text-primary transition-colors duration-200 font-medium"
                >
                  Home
                </button>
                <button
                  onClick={() => scrollToSection("how-it-works")}
                  className="text-muted-foreground hover:text-primary transition-colors duration-200 font-medium"
                >
                  About
                </button>
              </>
            ) : (
              <button
                onClick={() => navigateTo("/")}
                className="text-muted-foreground hover:text-primary transition-colors duration-200 font-medium"
              >
                Home
              </button>
            )}

            {/* Theme Toggle */}
            {mounted && (
              <button
                onClick={toggleTheme}
                className="p-2.5 rounded-lg bg-secondary hover:bg-secondary/80 transition-all duration-300"
                aria-label="Toggle theme"
              >
                {theme === "dark" ? (
                  <Sun className="w-5 h-5 text-foreground" />
                ) : (
                  <Moon className="w-5 h-5 text-foreground" />
                )}
              </button>
            )}

            <button
              onClick={() =>
                isHomePage ? scrollToSection("dashboard") : navigateTo("/monitor")
              }
              className="px-5 py-2.5 bg-primary text-primary-foreground rounded-lg font-semibold hover:bg-primary/90 transition-all duration-200 shadow-lg glow-primary"
            >
              {isHomePage ? "Dashboard" : "Monitor"}
            </button>
          </div>

          {/* Mobile Menu Button */}
          <div className="flex md:hidden items-center gap-2">
            {mounted && (
              <button
                onClick={toggleTheme}
                className="p-2 rounded-lg bg-secondary"
                aria-label="Toggle theme"
              >
                {theme === "dark" ? (
                  <Sun className="w-5 h-5 text-foreground" />
                ) : (
                  <Moon className="w-5 h-5 text-foreground" />
                )}
              </button>
            )}
            <button
              className="p-2 text-foreground"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {isMobileMenuOpen && (
          <div className="md:hidden glass-panel mt-2 p-4 rounded-xl animate-fade-in">
            <div className="flex flex-col gap-4">
              {isHomePage ? (
                <>
                  <button
                    onClick={() => scrollToSection("hero")}
                    className="text-left text-muted-foreground hover:text-primary transition-colors py-2"
                  >
                    Home
                  </button>
                  <button
                    onClick={() => scrollToSection("how-it-works")}
                    className="text-left text-muted-foreground hover:text-primary transition-colors py-2"
                  >
                    About
                  </button>
                </>
              ) : (
                <button
                  onClick={() => navigateTo("/")}
                  className="text-left text-muted-foreground hover:text-primary transition-colors py-2"
                >
                  Home
                </button>
              )}
              <button
                onClick={() =>
                  isHomePage ? scrollToSection("dashboard") : navigateTo("/monitor")
                }
                className="px-5 py-2.5 bg-primary text-primary-foreground rounded-lg font-semibold text-center"
              >
                {isHomePage ? "Dashboard" : "Monitor"}
              </button>
            </div>
          </div>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
