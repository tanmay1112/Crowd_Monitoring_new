import { Toaster } from "@/components/ui/toaster";

import { Toaster as Sonner } from "@/components/ui/sonner";

import { TooltipProvider } from "@/components/ui/tooltip";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { BrowserRouter, Routes, Route } from "react-router-dom";

import { ThemeProvider } from "@/components/ThemeProvider";

import { CameraProvider } from "@/contexts/CameraContext";

import Index from "./pages/Index";

import Dashboard from "./pages/Dashboard";

import Monitor from "./pages/Monitor";

import NotFound from "./pages/NotFound";



const queryClient = new QueryClient();



const App = () => (

  <QueryClientProvider client={queryClient}>

    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>

      <CameraProvider>

        <TooltipProvider>

          <Toaster />

          <Sonner />

          <BrowserRouter>

            <Routes>

              <Route path="/" element={<Index />} />

              <Route path="/dashboard" element={<Dashboard />} />

              <Route path="/monitor" element={<Monitor />} />

              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}

              <Route path="*" element={<NotFound />} />

            </Routes>

          </BrowserRouter>

        </TooltipProvider>

      </CameraProvider>

    </ThemeProvider>

  </QueryClientProvider>

);



export default App;

