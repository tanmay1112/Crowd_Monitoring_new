# 🚨 AI-Powered Crowd Monitoring & Stampede Risk Alert System

## 📖 Project Overview

A real-time computer vision system that detects people using CCTV input, calculates crowd density, predicts overcrowding trends using machine learning, and issues timely risk alerts before stampede-level situations occur.

### 🎯 Objectives

- **Real-time People Detection**: Using YOLOv8 object detection
- **Crowd Density Analysis**: Calculate people per square meter
- **Time-Series Forecasting**: Predict future crowd levels using LSTM & ARIMA
- **Intelligent Alert System**: Generate warnings based on risk thresholds
- **Visual Dashboard**: Monitor everything in real-time (React + Flask)

---

## 🏗️ System Architecture

```
┌─────────────────┐
│  CCTV Video     │
│  Input Stream   │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  YOLOv8         │  ◄── Object Detection
│  Detection      │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Density        │  ◄── Calculate density
│  Calculator     │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  LSTM + ARIMA   │  ◄── Time-series forecasting
│  Forecasting    │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Alert          │  ◄── Risk level alerts
│  Generation     │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Dashboard      │  ◄── Visual monitoring
│  (React+Flask)  │
└─────────────────┘
```

---

## 🛠️ Installation & Setup

### Prerequisites

- Python 3.13+ (recommended for TensorFlow compatibility)
- pip package manager
- Virtual environment tool

### Step 1: Create Virtual Environment

```bash
# Windows
python -m venv venv
venv\Scripts\activate

# Linux/Mac
python3 -m venv venv
source venv/bin/activate
```

### Step 2: Install Dependencies

```bash
pip install -r requirements.txt
```

### Step 3: Run Flask API Server

```bash
python api.py
```

The API server will start at `http://localhost:5000`

### Frontend Connection

The React frontend connects to this backend. Ensure:
- Backend is running on `http://localhost:5000`
- Frontend is configured with `VITE_API_URL=http://localhost:5000`
- Both are on the same network if not local

---

## 🌐 Flask REST API

The backend exposes a REST API for real-time frame processing by the frontend dashboard.

### API Endpoint: POST `/api/detect/frame`

Processes a single frame and returns detection results with overlays.

**Request Body:**
```json
{
  "frame": "base64_encoded_jpeg_image_string",
  "density": 3.5,
  "stats": {
    "fps": 30,
    "count": 15
  }
}
```

**Response Body:**
```json
{
  "annotated_frame": "base64_encoded_jpeg_string",
  "crowd_count": 15,
  "density": 3.5,
  "max_density": 4.2,
  "avg_density": 3.1,
  "zone_color": "yellow",
  "timestamp": "2026-03-10T15:30:45.123Z"
}
```

**Response Fields:**
| Field | Type | Description |
|-------|------|-------------|
| `annotated_frame` | string (base64) | Frame with bounding boxes and stats overlay |
| `crowd_count` | int | Number of people detected |
| `density` | float | Estimated people/m² |
| `max_density` | float | Peak density in session |
| `avg_density` | float | Average density so far |
| `zone_color` | string | "green" \| "yellow" \| "red" |
| `timestamp` | string | ISO 8601 timestamp |

**Example cURL Request:**
```bash
curl -X POST http://localhost:5000/api/detect/frame \
  -H "Content-Type: application/json" \
  -d '{
    "frame": "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "density": 3.5,
    "stats": {"fps": 30, "count": 15}
  }'
```

### Density Threshold System

Each camera in the frontend maintains independent thresholds:

| Threshold | Type | Control | Calculation |
|-----------|------|---------|-----------|
| **Safe Max** | float | ✏️ User editable | Direct input (e.g., 4) |
| **Warning** | float | 🔒 Auto-calculated | Safe Max × 1.5 |
| **Danger** | float | 🔒 Auto-calculated | Safe Max × 2 |

**Risk Level Assignment:**
```
SAFE   ─────────── if density < Warning threshold
WARNING ─────────── if Warning ≤ density < Danger threshold
DANGER ─────────── if density ≥ Danger threshold
```

**Backend Processing:**
- Receives current density from frontend
- Compares against provided thresholds
- Returns zone color (green/yellow/red) for overlay rendering
- No threshold persistence on backend (frontend is source of truth)

---

## 📁 Project Structure

```
_backend/
├── api.py                      # Flask REST API server
├── main.py                     # Legacy video processing (optional)
├── requirements.txt            # Python dependencies
├── yolov8n.pt                  # YOLOv8 model weights
│
├── models/                     # Core ML modules
│   ├── yolo_detector.py        # YOLOv8 people detection
│   ├── density_calculator.py   # Crowd density analysis
│   ├── lstm_forecaster.py      # LSTM time-series prediction
│   └── arima_forecaster.py     # ARIMA statistical prediction
│
├── utils/                      # Utility modules
│   ├── alert_system.py         # Alert generation & thresholds
│   └── visualization.py        # Plotting and visualization
│
├── data/                       # Data storage (if using video files)
│   ├── input/
│   ├── output/
│   └── models/
│
└── runs/                       # YOLO training runs (auto-generated)
```

---

## 🔧 Component Details

### 1. YOLOv8 Detection (`models/yolo_detector.py`)

- **Purpose**: Detect and count people in video frames
- **Model**: YOLOv8n (nano) - fast and accurate
- **Features**:
  - Real-time person detection
  - Bounding box visualization
  - Frame-by-frame counting

### 2. Density Calculator (`models/density_calculator.py`)

- **Purpose**: Calculate crowd density (people/m²)
- **Dynamic Thresholds**: Per-camera customization via frontend
- **Features**:
  - Frame-by-frame density estimation
  - Max/average density tracking
  - Color-coded risk levels based on thresholds

### 3. LSTM Forecaster (`models/lstm_forecaster.py`)

- **Purpose**: Deep learning-based time-series prediction
- **Status**: Disabled on Python 3.13 (TensorFlow unavailable)
- **Fallback**: ARIMA mode enabled for statistical predictions
- **Architecture**:
  - 2 LSTM layers (50 units each)
  - Dropout layers (20% rate)
  - Dense output layer

### 4. ARIMA Forecaster (`models/arima_forecaster.py`)

- **Purpose**: Statistical time-series prediction (primary on Python 3.13)
- **Model**: ARIMA(p, d, q) with auto-order selection
- **Features**:
  - Confidence intervals
  - Stationarity testing
  - Robust predictions with LSTM fallback

### 5. Alert System (`utils/alert_system.py`)

- **Purpose**: Generate risk alerts and recommendations
- **Integration**: Threshold-based alerts from frontend config
- **Triggers**:
  - Density threshold crossing
  - Increasing trend detection
  - Prediction-based warnings

---

## 📊 Output Examples

After running the system, you'll find:

### 1. Annotated Video

- **Location**: `data/output/detected_video.mp4`
- **Contains**:
  - Bounding boxes around detected people
  - Real-time crowd count overlay
  - Frame number display

### 2. Visualization Plots

- **crowd_counts.png**: People count over time
- **density_levels.png**: Density with risk thresholds
- **predictions.png**: LSTM vs ARIMA forecasts
- **model_comparison.png**: Performance metrics

### 3. Console Output

```
🚨 CROWD MONITORING ALERT - 2024-11-18 15:30:45
====================================================================
Current Density: 2.8 people/m²
Risk Level: CRITICAL
Alert Level: CRITICAL
Trend: INCREASING
Priority: 3/4
--------------------------------------------------------------------
Message: ⚠️ CRITICAL: Very high density! Deploy crowd management immediately.

⚠️ IMMEDIATE ACTION REQUIRED!

Recommended Actions:
  1. 🚨 Implement immediate crowd dispersal measures
  2. Stop entry of new people
  3. Open additional exit routes
  4. Alert emergency medical services
  5. Activate emergency protocols
====================================================================
```

---

## 🎓 For Your Presentation

### Key Points to Highlight:

1. **Problem Statement**

   - Stampede incidents cause fatalities
   - Need for proactive monitoring
   - Real-time prediction crucial

2. **Technical Implementation**

   - YOLOv8 for accurate detection
   - Both LSTM and ARIMA for robust predictions
   - Multi-level alert system
   - Modular architecture

3. **Demonstration Flow**

   - Show input video
   - Live detection process
   - Density calculation explanation
   - Compare LSTM vs ARIMA predictions
   - Alert generation demo

4. **Results & Metrics**

   - Detection accuracy
   - Prediction MAE/RMSE
   - Alert response time
   - System performance

5. **Future Enhancements**
   - React dashboard for monitoring
   - Flask API for mobile integration
   - Multi-camera support
   - Cloud deployment
   - SMS/Email notifications

---

## 📈 Model Comparison

| Feature                  | LSTM                  | ARIMA                    |
| ------------------------ | --------------------- | ------------------------ |
| **Type**                 | Deep Learning         | Statistical              |
| **Best For**             | Non-linear patterns   | Linear trends            |
| **Training Time**        | Slower                | Faster                   |
| **Accuracy**             | High for complex data | Good for simple patterns |
| **Confidence Intervals** | ❌                    | ✅                       |

**Recommendation**: Use both models and average predictions for best results!

---

## 🔮 Future Development Roadmap

### Phase 1 (Current)

- ✅ YOLOv8 detection
- ✅ Density calculation
- ✅ LSTM forecasting
- ✅ ARIMA forecasting
- ✅ Alert system

### Phase 2 (Next Steps)

- [ ] Flask REST API
- [ ] React dashboard
- [ ] Real-time WebSocket streaming
- [ ] Multiple camera support
- [ ] Database integration (MongoDB)

### Phase 3 (Advanced)

- [ ] Heat map visualization
- [ ] Crowd flow analysis
- [ ] Anomaly detection
- [ ] Mobile app integration
- [ ] Cloud deployment (AWS/Azure)
- [ ] SMS/Email notifications

---

## 🐛 Troubleshooting

### Issue: "Video file not found"

**Solution**: Ensure video is in `data/input/` folder and path is correct in `main.py`

### Issue: CUDA/GPU errors

**Solution**: Install CPU version of PyTorch:

```bash
pip install torch torchvision torchaudio
```

### Issue: "Model download failed"

**Solution**: YOLOv8 will auto-download on first run. Ensure internet connection.

### Issue: Low detection accuracy

**Solution**:

- Try different YOLOv8 models (yolov8s, yolov8m)
- Adjust confidence threshold in code
- Ensure good video quality

---

## 📝 Citation & Credits

This project uses:

- **YOLOv8**: Ultralytics (https://github.com/ultralytics/ultralytics)
- **TensorFlow/Keras**: For LSTM implementation
- **Statsmodels**: For ARIMA implementation
- **OpenCV**: For video processing

---

## 👥 Team & Contact

**Project**: Final Year B.Tech Project
**Domain**: AI/ML, Computer Vision, Time Series Forecasting

For questions or support, contact your project guide.

---

## 📄 License

This project is for educational purposes. Please cite appropriately if using in research or commercial applications.

---

**Good luck with your presentation! 🚀**
