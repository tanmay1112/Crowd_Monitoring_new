"""
Flask API Server for Crowd Monitoring System
Connects backend ML models to React frontend
"""

import os
import json
import numpy as np
from flask import Flask, request, jsonify
from flask_cors import CORS
from pathlib import Path
import sys

# Add project root to path
project_root = Path(__file__).parent
sys.path.append(str(project_root))

# Import custom modules with graceful fallback for TensorFlow
from models.yolo_detector import YOLODetector
from models.density_calculator import DensityCalculator
from models.arima_forecaster import ARIMAForecaster
from models.heatmap_generator import HeatmapGenerator

# Try to import LSTM but don't fail if TensorFlow is unavailable
try:
    from models.lstm_forecaster import LSTMForecaster
    LSTM_AVAILABLE = True
except ImportError as e:
    print(f"⚠️  Warning: LSTM Forecaster not available (TensorFlow issue: {str(e)})")
    print("    Using ARIMA forecasting as fallback")
    LSTM_AVAILABLE = False
    LSTMForecaster = None

from utils.alert_system import AlertSystem
from utils.visualization import Visualizer

# Initialize Flask app
app = Flask(__name__)
CORS(app)  # Enable CORS for all routes

# Initialize models (these will be loaded once on startup)
detector = None
density_calc = None
heatmap_generator = None
lstm_forecaster = None
arima_forecaster = None
alert_system = None


def initialize_models():
    """Initialize all ML models"""
    global detector, density_calc, heatmap_generator, lstm_forecaster, arima_forecaster, alert_system
    
    try:
        print("Initializing models...")
        detector = YOLODetector(model_name="yolov8n.pt", conf_threshold=0.5)
        density_calc = DensityCalculator(frame_width=1920, frame_height=1080)
        heatmap_generator = HeatmapGenerator(frame_width=1920, frame_height=1080)
        
        # Only initialize LSTM if available
        if LSTM_AVAILABLE:
            lstm_forecaster = LSTMForecaster()
        else:
            lstm_forecaster = None
            
        arima_forecaster = ARIMAForecaster()
        alert_system = AlertSystem()
        print("✅ All available models initialized successfully")
        if not LSTM_AVAILABLE:
            print("⚠️  Note: LSTM forecasting is unavailable, using ARIMA as fallback")
    except Exception as e:
        print(f"❌ Error initializing models: {str(e)}")


@app.route("/api/health", methods=["GET"])
def health_check():
    """Health check endpoint"""
    return jsonify({
        "status": "ok",
        "message": "Crowd Monitoring API is running",
        "models_loaded": detector is not None,
        "lstm_available": LSTM_AVAILABLE,
        "forecast_method": "LSTM+ARIMA" if LSTM_AVAILABLE else "ARIMA (fallback)"
    })


@app.route("/api/detect/video", methods=["POST"])
def detect_video():
    """
    Process video file and detect crowd
    Expects: multipart/form-data with 'video' file
    """
    try:
        if "video" not in request.files:
            return jsonify({"error": "No video file provided"}), 400
        
        video_file = request.files["video"]
        if video_file.filename == "":
            return jsonify({"error": "No selected file"}), 400
        
        # Save uploaded video temporarily
        upload_dir = "data/input"
        os.makedirs(upload_dir, exist_ok=True)
        video_path = os.path.join(upload_dir, video_file.filename)
        video_file.save(video_path)
        
        # Process video
        output_dir = "data/output"
        os.makedirs(output_dir, exist_ok=True)
        output_path = os.path.join(output_dir, f"detected_{video_file.filename}")
        
        crowd_counts = detector.process_video(
            video_path=video_path,
            output_path=output_path,
            display=False
        )
        
        return jsonify({
            "status": "success",
            "crowd_counts": crowd_counts,
            "output_video": output_path,
            "frame_count": len(crowd_counts)
        })
    
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/density/calculate", methods=["POST"])
def calculate_density():
    """
    Calculate crowd density from crowd counts
    Expects: JSON with 'crowd_counts' array
    """
    try:
        data = request.get_json()
        crowd_counts = data.get("crowd_counts", [])
        
        if not crowd_counts:
            return jsonify({"error": "No crowd counts provided"}), 400
        
        # Calculate densities
        densities = density_calc.calculate_density_series(crowd_counts)
        stats = density_calc.get_statistics(crowd_counts)
        
        return jsonify({
            "status": "success",
            "densities": densities,
            "statistics": {
                "mean_density": float(stats["mean_density"]),
                "max_density": float(stats["max_density"]),
                "current_level": stats["current_level"],
                "max_level": stats["max_level"],
                "danger_frames": int(stats["danger_frames"])
            }
        })
    
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/forecast/lstm", methods=["POST"])
def forecast_lstm():
    """
    LSTM-based crowd density forecasting
    Falls back to ARIMA if LSTM is unavailable
    Expects: JSON with 'density_series' array
    """
    try:
        data = request.get_json()
        density_series = data.get("density_series", [])
        forecast_steps = data.get("forecast_steps", 30)
        
        if not density_series:
            return jsonify({"error": "No density series provided"}), 400
        
        # If LSTM is not available, use ARIMA as fallback
        if not LSTM_AVAILABLE:
            forecast = arima_forecaster.forecast(
                np.array(density_series),
                steps=forecast_steps
            )
            return jsonify({
                "status": "success",
                "forecast": forecast.tolist() if hasattr(forecast, 'tolist') else forecast,
                "forecast_steps": forecast_steps,
                "note": "LSTM unavailable - using ARIMA fallback"
            })
        
        # Generate forecast with LSTM
        forecast = lstm_forecaster.forecast(
            np.array(density_series),
            steps=forecast_steps
        )
        
        return jsonify({
            "status": "success",
            "forecast": forecast.tolist() if hasattr(forecast, 'tolist') else forecast,
            "forecast_steps": forecast_steps
        })
    
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/forecast/arima", methods=["POST"])
def forecast_arima():
    """
    ARIMA-based crowd density forecasting
    Expects: JSON with 'density_series' array
    """
    try:
        data = request.get_json()
        density_series = data.get("density_series", [])
        forecast_steps = data.get("forecast_steps", 30)
        
        if not density_series:
            return jsonify({"error": "No density series provided"}), 400
        
        # Generate forecast
        forecast = arima_forecaster.forecast(
            np.array(density_series),
            steps=forecast_steps
        )
        
        return jsonify({
            "status": "success",
            "forecast": forecast.tolist() if hasattr(forecast, 'tolist') else forecast,
            "forecast_steps": forecast_steps
        })
    
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/alerts/check", methods=["POST"])
def check_alerts():
    """
    Check for crowd monitoring alerts
    Expects: JSON with 'density' and 'forecast' values
    """
    try:
        data = request.get_json()
        current_density = data.get("current_density", 0)
        density_trend = data.get("density_trend", [])
        forecast = data.get("forecast", [])
        
        # Generate alerts
        alerts = alert_system.check_alerts(
            current_density=current_density,
            density_trend=density_trend,
            forecast=forecast
        )
        
        return jsonify({
            "status": "success",
            "alerts": alerts,
            "alert_count": len(alerts)
        })
    
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/detect/frame", methods=["POST"])
def detect_frame():
    """
    Detect crowd in a single frame (from webcam or image)
    Returns annotated frame with overlays
    Expects: JSON with 'frame' as base64-encoded image and optional stats
    """
    try:
        import base64
        import cv2
        from io import BytesIO
        
        data = request.get_json()
        frame_data = data.get("frame")
        stats = data.get("stats", {})  # Optional: current_density, max_density, avg_density, fps, risk_level
        
        if not frame_data:
            return jsonify({"error": "No frame data provided"}), 400
        
        # Decode base64 frame
        if isinstance(frame_data, str):
            # Remove data URI prefix if present
            if frame_data.startswith("data:image"):
                frame_data = frame_data.split(",")[1]
            frame_bytes = base64.b64decode(frame_data)
            nparr = np.frombuffer(frame_bytes, np.uint8)
            frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        else:
            frame = frame_data
        
        if frame is None:
            return jsonify({"error": "Invalid frame data"}), 400
        
        # Detect people in frame using YOLO
        crowd_count, boxes, annotated_frame = detector.detect_people(frame)
        
        # Get frame dimensions for density calculation
        height, width = annotated_frame.shape[:2]
        
        # Calculate density for this single frame
        frame_area = (width * height) / 1000000  # Convert to square meters
        density = crowd_count / frame_area if frame_area > 0 else 0
        
        # Extract bottom-center points from detected people
        person_points = []
        for box in boxes:
            # box format: [x1, y1, x2, y2, confidence, class_id]
            x1, y1, x2, y2 = box[:4]
            # Calculate bottom-center point
            bottom_center_x = int((x1 + x2) / 2)
            bottom_center_y = int(y2)  # Bottom of the box
            person_points.append((bottom_center_x, bottom_center_y))
        
        # Apply ROI filtering (if ROI mask is provided)
        roi_mask = data.get("roi_mask")
        filtered_points = person_points
        if roi_mask:
            # Decode ROI mask if provided as base64
            if isinstance(roi_mask, str):
                if roi_mask.startswith("data:image"):
                    roi_mask = roi_mask.split(",")[1]
                mask_bytes = base64.b64decode(roi_mask)
                mask_nparr = np.frombuffer(mask_bytes, np.uint8)
                roi_mask = cv2.imdecode(mask_nparr, cv2.IMREAD_GRAYSCALE)
            
            # Filter points that are within ROI (mask value > 0)
            if roi_mask is not None:
                filtered_points = []
                for x, y in person_points:
                    if 0 <= y < roi_mask.shape[0] and 0 <= x < roi_mask.shape[1]:
                        if roi_mask[y, x] > 0:
                            filtered_points.append((x, y))
        
        # Generate Gaussian heatmap
        if heatmap_generator:
            # Update heatmap dimensions to match actual frame dimensions
            heatmap_generator.update_frame_dimensions(width, height)
            
            # Reset heatmap for new frame
            heatmap_generator.reset_heatmap()
            
            # Add Gaussian distributions for each detected person
            if filtered_points:
                heatmap_generator.add_multiple_gaussians(filtered_points, intensity=1.0)
                print(f"Added {len(filtered_points)} person points to heatmap")
            else:
                print("No filtered points for heatmap generation")
            
            # Normalize heatmap to 0-255 range
            heatmap_generator.normalize_heatmap()
            
            # Apply thermal colormap
            thermal_heatmap = heatmap_generator.apply_thermal_colormap()
            
            # Apply ROI mask if provided
            if roi_mask is not None:
                thermal_heatmap = heatmap_generator.apply_roi_mask(roi_mask, thermal_heatmap)
            
            # Convert thermal heatmap to base64
            ret, buffer = cv2.imencode('.jpg', thermal_heatmap)
            if ret:
                heatmap_base64 = base64.b64encode(buffer).decode('utf-8')
                print(f"Generated heatmap data, size: {len(heatmap_base64)} bytes")
            else:
                heatmap_base64 = None
                print("Failed to encode heatmap")
        else:
            heatmap_base64 = None
            print("Heatmap generator not initialized")
        
        # Add overlay stats to frame
        overlay_frame = annotated_frame.copy()
        
        # Determine risk level color
        current_density = stats.get("current_density", density)
        if current_density > 8:
            zone_color = (0, 0, 255)  # Red (BGR)
            risk_text = "DANGER"
        elif current_density > 4:
            zone_color = (0, 165, 255)  # Orange/Yellow (BGR)
            risk_text = "WARNING"
        else:
            zone_color = (0, 255, 0)  # Green (BGR)
            risk_text = "SAFE"
        
        # Draw semi-transparent background for text
        cv2.rectangle(overlay_frame, (10, 10), (400, 280), (0, 0, 0), -1)
        cv2.rectangle(overlay_frame, (10, 10), (400, 280), zone_color, 3)
        
        # Prepare text data
        fps = stats.get("fps", 0)
        max_density = stats.get("max_density", 0)
        avg_density = stats.get("avg_density", 0)
        
        # Add stats text
        font = cv2.FONT_HERSHEY_SIMPLEX
        font_scale = 0.7
        font_thickness = 2
        color_white = (255, 255, 255)
        
        y_offset = 35
        cv2.putText(overlay_frame, f"People Count: {crowd_count}", (20, y_offset), font, font_scale, color_white, font_thickness)
        
        y_offset += 35
        cv2.putText(overlay_frame, f"Current Density: {density:.2f} p/m2", (20, y_offset), font, font_scale, color_white, font_thickness)
        
        y_offset += 35
        cv2.putText(overlay_frame, f"Max Density: {max_density:.2f} p/m2", (20, y_offset), font, font_scale, color_white, font_thickness)
        
        y_offset += 35
        cv2.putText(overlay_frame, f"Avg Density: {avg_density:.2f} p/m2", (20, y_offset), font, font_scale, color_white, font_thickness)
        
        y_offset += 35
        cv2.putText(overlay_frame, f"FPS: {fps}", (20, y_offset), font, font_scale, color_white, font_thickness)
        
        y_offset += 35
        cv2.putText(overlay_frame, f"Zone: {risk_text}", (20, y_offset), font, font_scale, zone_color, font_thickness)
        
        # Convert annotated frame to base64
        ret, buffer = cv2.imencode('.jpg', overlay_frame)
        if not ret:
            raise Exception("Failed to encode frame")
        
        frame_base64 = base64.b64encode(buffer).decode('utf-8')
        
        return jsonify({
            "status": "success",
            "crowd_count": crowd_count,
            "density": float(density),
            "frame_width": width,
            "frame_height": height,
            "frame_area_m2": float(frame_area),
            "annotated_frame": frame_base64,
            "heatmap_data": heatmap_base64,
            "zone": risk_text,
            "person_points": len(filtered_points)
        })
    
    except Exception as e:
        print(f"Error in detect_frame: {str(e)}")
        return jsonify({"error": str(e)}), 500


@app.route("/api/stats/summary", methods=["GET"])
def get_summary_stats():
    """
    Get overall summary statistics
    """
    try:
        return jsonify({
            "status": "success",
            "system_status": "operational",
            "models_ready": all([detector, density_calc, arima_forecaster]),
            "lstm_available": LSTM_AVAILABLE,
            "api_version": "1.0.0",
            "forecast_method": "LSTM+ARIMA" if LSTM_AVAILABLE else "ARIMA (fallback)"
        })
    
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ──────────────────────────────────────────────────────────────────────
# NEW: Area-Based Zone Scan Endpoint
# ──────────────────────────────────────────────────────────────────────

from models.area_zone_scanner import AreaZoneScanner
import base64

@app.route("/api/scan/area_zones", methods=["POST"])
def scan_area_zones():
    """
    Detect DANGER / SAFE zones for a user-defined area size.

    Request JSON
    ------------
    {
        "frame_b64"   : "<base64-encoded JPEG/PNG frame>",
        "area_m2"     : 25.0,          // physical area in square metres
        "ppm"         : 50.0,          // pixels per metre (calibration)
        "threshold"   : 2.0,           // persons/m² danger threshold
        "overlap"     : 0.5            // sliding-window overlap (0–1)
    }

    Response JSON
    -------------
    {
        "status"        : "success",
        "overall_status": "DANGER" | "SAFE",
        "total_persons" : 12,
        "area_m2"       : 25.0,
        "window_px"     : [200, 200],
        "threshold_count": 50,
        "danger_zones"  : [{"x":…,"y":…,"w":…,"h":…,"count":…,"density":…}, …],
        "safe_zones_count": 4,
        "annotated_frame_b64": "<base64-encoded annotated JPEG>"
    }
    """
    try:
        data = request.get_json(force=True)

        # ── Validate inputs ──────────────────────────────
        if "frame_b64" not in data:
            return jsonify({"error": "frame_b64 is required"}), 400
        if "area_m2" not in data or float(data["area_m2"]) <= 0:
            return jsonify({"error": "area_m2 must be a positive number"}), 400

        area_m2   = float(data["area_m2"])
        ppm       = float(data.get("ppm",       50.0))
        threshold = float(data.get("threshold",  2.0))
        overlap   = float(data.get("overlap",    0.5))

        # ── Decode frame ─────────────────────────────────
        img_bytes = base64.b64decode(data["frame_b64"])
        img_arr   = np.frombuffer(img_bytes, dtype=np.uint8)
        frame     = cv2.imdecode(img_arr, cv2.IMREAD_COLOR)
        if frame is None:
            return jsonify({"error": "Could not decode frame image"}), 400

        # ── Person detection ─────────────────────────────
        if detector is None:
            return jsonify({"error": "Models not initialised — call /api/health first"}), 503

        count, boxes, annotated = detector.detect_people(frame)

        # ── Zone scan ────────────────────────────────────
        scanner = AreaZoneScanner(
            area_m2=area_m2,
            pixels_per_metre=ppm,
            persons_per_m2_threshold=threshold,
            window_overlap=overlap,
            show_safe_zones=False,
            show_moderate_zones=True,
        )
        result = scanner.scan_frame(frame, boxes)
        annotated_out = scanner.draw(annotated, result)

        # ── Encode annotated frame ────────────────────────
        _, buf = cv2.imencode(".jpg", annotated_out, [cv2.IMWRITE_JPEG_QUALITY, 80])
        annotated_b64 = base64.b64encode(buf).decode("utf-8")

        return jsonify({
            "status"         : "success",
            "overall_status" : result.overall_status,
            "total_persons"  : result.total_persons,
            "area_m2"        : result.area_m2,
            "window_px"      : list(result.window_px),
            "threshold_count": result.threshold_count,
            "danger_zones"   : [
                {
                    "x": z.x, "y": z.y, "w": z.w, "h": z.h,
                    "count": z.person_count,
                    "density": round(z.density, 2),
                }
                for z in result.danger_zones
            ],
            "safe_zones_count"   : len(result.safe_zones),
            "annotated_frame_b64": annotated_b64,
        })

    except Exception as e:
        print(f"Error in scan_area_zones: {e}")
        return jsonify({"error": str(e)}), 500


@app.errorhandler(404)
def not_found(error):
    """Handle 404 errors"""
    return jsonify({"error": "Endpoint not found"}), 404


@app.errorhandler(500)
def internal_error(error):
    """Handle 500 errors"""
    return jsonify({"error": "Internal server error"}), 500


if __name__ == "__main__":
    # Create necessary directories
    os.makedirs("data/input", exist_ok=True)
    os.makedirs("data/output", exist_ok=True)
    
    # Initialize models
    initialize_models()
    
    # Run Flask app
    print("\n" + "=" * 80)
    print("🚀 Starting Crowd Monitoring API Server")
    print("=" * 80)
    print("API Running at: http://localhost:5000")
    print("Endpoints:")
    print("  GET  /api/health - Health check")
    print("  GET  /api/stats/summary - Summary statistics")
    print("  POST /api/detect/video - Detect crowd in video")
    print("  POST /api/density/calculate - Calculate density")
    print("  POST /api/forecast/lstm - LSTM forecasting")
    print("  POST /api/forecast/arima - ARIMA forecasting")
    print("  POST /api/alerts/check - Check for alerts")
    print("=" * 80 + "\n")
    
    app.run(debug=True, host="0.0.0.0", port=5000)
    