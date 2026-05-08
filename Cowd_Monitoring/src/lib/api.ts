/**
 * API Client for Crowd Monitoring Backend
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export const api = {
  /**
   * Health check - verify backend is running
   */
  async healthCheck() {
    try {
      const response = await fetch(`${API_BASE_URL}/api/health`);
      return response.json();
    } catch (error) {
      console.error("Health check failed:", error);
      throw error;
    }
  },

  /**
   * Get summary statistics
   */
  async getSummaryStats() {
    try {
      const response = await fetch(`${API_BASE_URL}/api/stats/summary`);
      return response.json();
    } catch (error) {
      console.error("Failed to get summary stats:", error);
      throw error;
    }
  },

  /**
   * Upload video and detect crowd
   */
  async detectVideo(videoFile: File) {
    try {
      const formData = new FormData();
      formData.append("video", videoFile);

      const response = await fetch(`${API_BASE_URL}/api/detect/video`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return response.json();
    } catch (error) {
      console.error("Video detection failed:", error);
      throw error;
    }
  },

  /**
   * Detect crowd in a single frame (from webcam)
   */
  async detectFrame(frameData: string, stats?: {
    current_density?: number;
    max_density?: number;
    avg_density?: number;
    fps?: number;
    risk_level?: string;
    selected_boxes_count?: number;
    total_boxes?: number;
    is_cropped?: boolean;
  }) {
    try {
      const response = await fetch(`${API_BASE_URL}/api/detect/frame`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ frame: frameData, stats }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return response.json();
    } catch (error) {
      console.error("Frame detection failed:", error);
      throw error;
    }
  },

  /**
   * Calculate crowd density from crowd counts
   */
  async calculateDensity(crowdCounts: number[]) {
    try {
      const response = await fetch(`${API_BASE_URL}/api/density/calculate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ crowd_counts: crowdCounts }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return response.json();
    } catch (error) {
      console.error("Density calculation failed:", error);
      throw error;
    }
  },

  /**
   * LSTM-based forecasting
   */
  async forecastLSTM(
    densitySeries: number[],
    forecastSteps: number = 30
  ) {
    try {
      const response = await fetch(`${API_BASE_URL}/api/forecast/lstm`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          density_series: densitySeries,
          forecast_steps: forecastSteps,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return response.json();
    } catch (error) {
      console.error("LSTM forecast failed:", error);
      throw error;
    }
  },

  /**
   * ARIMA-based forecasting
   */
  async forecastARIMA(
    densitySeries: number[],
    forecastSteps: number = 30
  ) {
    try {
      const response = await fetch(`${API_BASE_URL}/api/forecast/arima`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          density_series: densitySeries,
          forecast_steps: forecastSteps,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return response.json();
    } catch (error) {
      console.error("ARIMA forecast failed:", error);
      throw error;
    }
  },

  /**
   * Check for alerts based on crowd density
   */
  async checkAlerts(
    currentDensity: number,
    densityTrend: number[],
    forecast: number[]
  ) {
    try {
      const response = await fetch(`${API_BASE_URL}/api/alerts/check`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          current_density: currentDensity,
          density_trend: densityTrend,
          forecast: forecast,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return response.json();
    } catch (error) {
      console.error("Alert check failed:", error);
      throw error;
    }
  },
};

export default api;