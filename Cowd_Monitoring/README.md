# 🚨 Crowd Monitoring & Stampede Prevention Dashboard

A real-time multi-camera crowd density monitoring system with AI-powered people detection, automated alerts, and heatmap visualization for stampede prevention.

## 📋 Features

- ✅ **Real-time Multi-Camera Monitoring** - Support 1, 2, or more cameras with independent analysis
- ✅ **Live Webcam Streaming** - Direct webcam feed processing via getUserMedia API (~30 FPS)
- ✅ **YOLOv8 People Detection** - Real-time bounding boxes and person count overlays
- ✅ **Crowd Density Calculation** - Estimated people/m² with current, max, and average tracking
- ✅ **Custom Density Thresholds** - Per-camera configurable safe/warning/danger levels
- ✅ **Automatic Risk Assessment** - 3-tier system (Safe → Warning → Danger)
- ✅ **Real-time Heatmaps** - Color-coded density visualization (Green → Yellow → Red)
- ✅ **FPS Monitoring** - Live frame capture rate display
- ✅ **Alert System** - Timestamps for risk level changes

## 🏗️ Architecture

```
Frontend (React + TypeScript)          Backend (Flask + Python)
┌─────────────────────────┐           ┌──────────────────────┐
│ MonitorDashboard        │──HTTP──→  │ Flask API            │
│  ├─ CameraMonitorBlock  │  POST     │  ├─ /api/detect      │
│  ├─ HeatmapVisualization│  /frame   │  ├─ YOLOv8 Detection │
│  └─ Stats Management    │  ←─JSON── │  └─ OpenCV Overlays  │
└─────────────────────────┘           └──────────────────────┘
```

## 🚀 Quick Start

### Prerequisites
- Node.js & npm (for frontend)
- Python 3.13+ (for backend)
- Webcam access

### Frontend Setup

```bash
cd Cowd_Monitoring

# Install dependencies
npm install

# Start development server
npm run dev
```

Frontend runs at `http://localhost:8080`

### Backend Setup

```bash
cd ../_backend

# Create virtual environment (optional)
python -m venv venv
venv\Scripts\activate  # Windows

# Install dependencies
pip install -r requirements.txt

# Start Flask server
python app.py
```

Backend API runs at `http://localhost:5000`

## 📊 How to Use

1. **Open Dashboard** - Navigate to `http://localhost:8080`
2. **Monitor Page** - Click "Start Monitoring" to go to live monitoring
3. **Add Cameras** - Select number of cameras (1, 2, 3, or more)
4. **Select Camera Device** - Choose which webcam/device for each block
5. **Configure Thresholds** - Set "Safe Max" density level
   - **Warning** = Safe Max × 1.5 (auto-calculated)
   - **Danger** = Safe Max × 2 (auto-calculated)
6. **Start Streaming** - Click "Start Camera" button
7. **View Analytics** - See real-time stats, heatmap, and risk level

## ⚙️ Density Threshold System

Each camera has independent thresholds:

| Threshold | Control | Calculation |
|-----------|---------|-------------|
| **Safe Max** | ✏️ User edits | Direct input (e.g., 4) |
| **Warning** | 🔒 Read-only | Automatically = Safe × 1.5 |
| **Danger** | 🔒 Read-only | Automatically = Safe × 2 |

**Example:**
- User sets Safe Max = 5 people/m²
- System auto-calculates Warning = 7.5 people/m²
- System auto-calculates Danger = 10 people/m²

**Risk Level Assignment:**
- 🟢 **SAFE**: Density < Warning threshold
- 🟡 **WARNING**: Warning ≤ Density < Danger threshold
- 🔴 **DANGER**: Density ≥ Danger threshold

## 📁 Project Structure

```
_backend/
  ├── app.py              # Flask API server
  ├── requirements.txt    # Python dependencies
  └── models/
      ├── yolo_detector.py          # YOLOv8 integration
      ├── density_calculator.py      # Crowd density analysis
      ├── lstm_forecaster.py         # Time-series forecasting
      └── arima_forecaster.py        # ARIMA fallback

Cowd_Monitoring/
  ├── src/
  │   ├── components/
  │   │   ├── MonitorDashboard.tsx      # Multi-camera grid
  │   │   ├── CameraMonitorBlock.tsx    # Individual camera handler
  │   │   └── HeatmapVisualization.tsx  # Density heatmap
  │   ├── pages/
  │   │   ├── Index.tsx               # Landing page
  │   │   └── NotFound.tsx
  │   └── App.tsx
  ├── package.json
  └── vite.config.ts
```

## 🔧 Technologies

**Frontend:**
- React 18 + TypeScript
- Vite (dev server & build tool)
- Tailwind CSS + shadcn/ui
- Canvas API (frame rendering & heatmaps)

**Backend:**
- Flask + Flask-CORS
- YOLOv8 (Ultralytics)
- OpenCV (image processing)
- Python 3.13

## 🐛 Troubleshooting

| Issue | Solution |
|-------|----------|
| Black screen when camera starts | Ensure webcam has permission; try refreshing page |
| Backend not responding | Check Flask is running on port 5000; verify no firewall blocking |
| "015" in Safe Max field | Use only direct text input; no arrow buttons |
| Heatmap not updating | Ensure camera is actively streaming |
| Multiple cameras won't sync | Each block is independent; set thresholds individually |

## 📝 API Endpoints

### POST `/api/detect/frame`
Sends frame for detection and receives annotated response.

**Request:**
```json
{
  "frame": "base64_encoded_jpeg",
  "density": 3.5,
  "stats": { "fps": 30, "count": 15 }
}
```

**Response:**
```json
{
  "annotated_frame": "base64_encoded_jpeg",
  "crowd_count": 15,
  "density": 3.5,
  "zone_color": "green"
}
```

## 📌 Known Limitations

- LSTM forecasting disabled (TensorFlow unavailable on Python 3.13) - using ARIMA fallback
- Single-frame analysis (no temporal trending yet)
- No video recording functionality
- No historical data persistence

## 🎯 Future Enhancements

- [ ] Historical data storage & analytics
- [ ] Video recording & export
- [ ] Email/SMS alerts on danger threshold breach
- [ ] Multi-site dashboard
- [ ] Predictive trend analysis
- [ ] Custom alert configurations

## 📧 Support

For issues or questions, please check the troubleshooting section or create an issue.
