"""
Simple test script to verify backend models load correctly
"""

import sys
from pathlib import Path

# Add project root to path
project_root = Path(__file__).parent
sys.path.append(str(project_root))

print("Testing backend models...\n")

# Test YOLO Detector
try:
    from models.yolo_detector import YOLODetector
    print("✅ YOLODetector imported successfully")
except Exception as e:
    print(f"❌ YOLODetector failed: {e}")

# Test Density Calculator
try:
    from models.density_calculator import DensityCalculator
    print("✅ DensityCalculator imported successfully")
except Exception as e:
    print(f"❌ DensityCalculator failed: {e}")

# Test LSTM Forecaster (expected to fail without TensorFlow)
try:
    from models.lstm_forecaster import LSTMForecaster
    print("✅ LSTMForecaster imported successfully")
    try:
        lstm = LSTMForecaster()
        print("   ✅ LSTMForecaster instantiated")
    except ImportError as e:
        print(f"   ⚠️  LSTMForecaster requires TensorFlow (expected on Python 3.13)")
except Exception as e:
    print(f"❌ LSTMForecaster import failed: {e}")

# Test ARIMA Forecaster
try:
    from models.arima_forecaster import ARIMAForecaster
    print("✅ ARIMAForecaster imported successfully")
except Exception as e:
    print(f"❌ ARIMAForecaster failed: {e}")

# Test Alert System
try:
    from utils.alert_system import AlertSystem
    print("✅ AlertSystem imported successfully")
except Exception as e:
    print(f"❌ AlertSystem failed: {e}")

# Test Visualization
try:
    from utils.visualization import Visualizer
    print("✅ Visualizer imported successfully")
except Exception as e:
    print(f"❌ Visualizer failed: {e}")

print("\n" + "="*50)
print("Backend Model Import Test Complete!")
print("="*50)
