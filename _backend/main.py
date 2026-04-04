"""
Main Execution Script
AI-Powered Crowd Monitoring & Stampede Risk Alert System
"""

import os
import sys
import numpy as np
from pathlib import Path

# Add project root to path
project_root = Path(__file__).parent
sys.path.append(str(project_root))

# Import custom modules
from models.yolo_detector import YOLODetector
from models.density_calculator import DensityCalculator
from models.lstm_forecaster import LSTMForecaster
from models.arima_forecaster import ARIMAForecaster
from utils.alert_system import AlertSystem
from utils.visualization import Visualizer


def create_project_structure():
    """Create necessary project directories"""
    dirs = ["data/input", "data/output", "data/models", "models", "utils", "backend"]
    for dir_path in dirs:
        os.makedirs(dir_path, exist_ok=True)
    print("✅ Project structure created!")


def main():
    """Main execution function"""

    print("=" * 80)
    print(" 🚨 AI-POWERED CROWD MONITORING & STAMPEDE RISK ALERT SYSTEM 🚨")
    print("=" * 80)

    # Create project structure
    create_project_structure()

    # Configuration
    VIDEO_PATH = "data/input/sample_video.mp4"  # Update this path
    OUTPUT_VIDEO = "data/output/detected_video.mp4"

    # Check if video exists
    if not os.path.exists(VIDEO_PATH):
        print(f"\n❌ Error: Video file not found at {VIDEO_PATH}")
        print("\n📌 Instructions:")
        print("   1. Place your test video in 'data/input/' folder")
        print("   2. Update VIDEO_PATH in main.py")
        print("   3. Run the script again")
        print("\n💡 You can download sample crowd videos from:")
        print("   - YouTube (search 'crowd footage')")
        print("   - Pexels: https://www.pexels.com/search/videos/crowd/")
        print("   - Pixabay: https://pixabay.com/videos/search/crowd/")
        return

    # ==================== STEP 1: YOLO DETECTION ====================
    print("\n" + "=" * 80)
    print("STEP 1: YOLO OBJECT DETECTION")
    print("=" * 80)

    detector = YOLODetector(model_name="yolov8n.pt", conf_threshold=0.5)
    crowd_counts = detector.process_video(
        video_path=VIDEO_PATH,
        output_path=OUTPUT_VIDEO,
        display=False,  # Set to True if you want to see live detection
    )

    if not crowd_counts:
        print("❌ Error: No detections found in video")
        return

    # ==================== STEP 2: DENSITY CALCULATION ====================
    print("\n" + "=" * 80)
    print("STEP 2: CROWD DENSITY CALCULATION")
    print("=" * 80)

    # Get video dimensions (for density calculation)
    import cv2

    cap = cv2.VideoCapture(VIDEO_PATH)
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    cap.release()

    density_calc = DensityCalculator(frame_width=width, frame_height=height)
    densities = density_calc.calculate_density_series(crowd_counts)
    stats = density_calc.get_statistics(crowd_counts)

    print(f"\n📊 Density Statistics:")
    print(f"   Mean Density: {stats['mean_density']:.2f} people/m²")
    print(f"   Max Density: {stats['max_density']:.2f} people/m²")
    print(f"   Current Level: {stats['current_level'].upper()}")
    print(f"   Max Level: {stats['max_level'].upper()}")
    print(f"   Danger Frames: {stats['danger_frames']}")

    # ==================== STEP 3: LSTM FORECASTING ====================
    print("\n" + "=" * 80)
    print("STEP 3: LSTM TIME-SERIES FORECASTING")
    print("=" * 80)

    lstm_model = LSTMForecaster(lookback=30, forecast_steps=10)

    # Split data for training (use 80% for training)
    train_size = int(len(crowd_counts) * 0.8)
    train_data = crowd_counts[:train_size]
    test_data = crowd_counts[train_size:]

    # Train LSTM
    lstm_model.train(train_data, epochs=50, batch_size=32, verbose=0)

    # Make predictions
    lstm_predictions = lstm_model.predict(crowd_counts[-lstm_model.lookback :])

    print(f"\n🔮 LSTM Predictions (next {len(lstm_predictions)} frames):")
    for i, pred in enumerate(lstm_predictions, 1):
        print(f"   Frame +{i}: {pred:.1f} people")

    # Evaluate LSTM
    if len(test_data) >= lstm_model.lookback:
        lstm_metrics = lstm_model.evaluate_model(test_data)
        print(f"\n📈 LSTM Evaluation Metrics:")
        print(f"   MAE: {lstm_metrics['mae']:.2f}")
        print(f"   RMSE: {lstm_metrics['rmse']:.2f}")

    # ==================== STEP 4: ARIMA FORECASTING ====================
    print("\n" + "=" * 80)
    print("STEP 4: ARIMA TIME-SERIES FORECASTING")
    print("=" * 80)

    arima_model = ARIMAForecaster(order=(5, 1, 2), forecast_steps=10)

    # Train ARIMA
    arima_info = arima_model.train(train_data, auto_order=False)

    # Make predictions
    arima_predictions = arima_model.predict()

    print(f"\n🔮 ARIMA Predictions (next {len(arima_predictions)} frames):")
    for i, pred in enumerate(arima_predictions, 1):
        print(f"   Frame +{i}: {pred:.1f} people")

    # Get confidence intervals
    lower, upper = arima_model.get_prediction_intervals()
    print(f"\n📊 95% Confidence Intervals:")
    print(f"   Lower bound: {lower[0]:.1f} - {lower[-1]:.1f}")
    print(f"   Upper bound: {upper[0]:.1f} - {upper[-1]:.1f}")

    # Evaluate ARIMA
    if len(test_data) >= 30:
        arima_metrics = arima_model.evaluate_model(train_data, test_data)
        print(f"\n📈 ARIMA Evaluation Metrics:")
        print(f"   MAE: {arima_metrics['mae']:.2f}")
        print(f"   RMSE: {arima_metrics['rmse']:.2f}")
        print(f"   MAPE: {arima_metrics['mape']:.2f}%")

    # ==================== STEP 5: ALERT GENERATION ====================
    print("\n" + "=" * 80)
    print("STEP 5: RISK ALERT GENERATION")
    print("=" * 80)

    alert_system = AlertSystem()

    # Generate alert for current situation
    current_density = densities[-1]
    current_level = density_calc.get_density_level(current_density)

    # Calculate predicted densities
    lstm_pred_densities = [
        density_calc.calculate_density(int(p)) for p in lstm_predictions
    ]
    arima_pred_densities = [
        density_calc.calculate_density(int(p)) for p in arima_predictions
    ]

    # Use average of both predictions
    avg_pred_densities = [
        (l + a) / 2 for l, a in zip(lstm_pred_densities, arima_pred_densities)
    ]

    alert = alert_system.generate_alert(
        current_density=current_density,
        density_level=current_level,
        predicted_densities=avg_pred_densities,
    )

    alert_system.print_alert(alert)

    if alert_system.should_notify(alert):
        print("\n🔔 NOTIFICATION TRIGGERED!")
        recommendations = alert_system.get_recommendations(alert)
        print("\n📋 Recommended Actions:")
        for i, rec in enumerate(recommendations, 1):
            print(f"   {i}. {rec}")

    # ==================== STEP 6: VISUALIZATION ====================
    print("\n" + "=" * 80)
    print("STEP 6: GENERATING VISUALIZATIONS")
    print("=" * 80)

    visualizer = Visualizer(output_dir="data/output")

    # Plot 1: Crowd counts
    visualizer.plot_crowd_counts(
        crowd_counts=crowd_counts,
        title="Crowd Count Over Time",
        save_path="data/output/crowd_counts.png",
    )

    # Plot 2: Density levels
    visualizer.plot_density_levels(
        densities=densities,
        thresholds=density_calc.density_thresholds,
        title="Crowd Density and Risk Levels",
        save_path="data/output/density_levels.png",
    )

    # Plot 3: Predictions comparison
    visualizer.plot_predictions(
        historical_data=crowd_counts[-50:],  # Last 50 frames
        predictions_lstm=lstm_predictions,
        predictions_arima=arima_predictions,
        title="Crowd Prediction Comparison (LSTM vs ARIMA)",
        save_path="data/output/predictions.png",
    )

    # Plot 4: Model comparison
    if len(test_data) >= 30:
        visualizer.plot_model_comparison(
            metrics_lstm=lstm_metrics if "lstm_metrics" in locals() else {},
            metrics_arima=arima_metrics if "arima_metrics" in locals() else {},
            title="Model Performance Comparison",
            save_path="data/output/model_comparison.png",
        )

    # ==================== SUMMARY ====================
    print("\n" + "=" * 80)
    print("📊 SYSTEM SUMMARY")
    print("=" * 80)
    print(f"\n✅ Video Processing: Complete")
    print(f"   - Total Frames: {len(crowd_counts)}")
    print(f"   - Detections: {sum(crowd_counts)} people (total)")
    print(f"   - Output Video: {OUTPUT_VIDEO}")

    print(f"\n✅ Density Analysis: Complete")
    print(f"   - Current Density: {current_density:.2f} people/m²")
    print(f"   - Risk Level: {current_level.upper()}")

    print(f"\n✅ Forecasting: Complete")
    print(f"   - LSTM Predictions: {len(lstm_predictions)} future frames")
    print(f"   - ARIMA Predictions: {len(arima_predictions)} future frames")

    print(f"\n✅ Alert System: Active")
    print(f"   - Current Alert: {alert['alert_level'].upper()}")
    print(f"   - Requires Action: {alert['requires_action']}")

    print(f"\n✅ Visualizations: Saved to data/output/")

    print("\n" + "=" * 80)
    print("🎉 ALL TASKS COMPLETED SUCCESSFULLY!")
    print("=" * 80)
    print("\n💡 Next Steps for Your Presentation:")
    print("   1. Show the output video: data/output/detected_video.mp4")
    print("   2. Explain the detection process using YOLO")
    print("   3. Present the density analysis graphs")
    print("   4. Compare LSTM vs ARIMA predictions")
    print("   5. Demonstrate the alert system")
    print("   6. Discuss future dashboard integration (React + Flask)")

    print("\n🚀 For Dashboard Development:")
    print("   - Backend: Flask API is ready in backend/app.py")
    print("   - Frontend: React components can be added in frontend/")
    print("   - Real-time: Use WebSocket for live video streaming")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\n\n⚠️ Process interrupted by user")
    except Exception as e:
        print(f"\n\n❌ Error: {str(e)}")
        import traceback

        traceback.print_exc()
