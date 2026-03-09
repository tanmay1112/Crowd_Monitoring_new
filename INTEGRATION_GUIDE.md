# Frontend-Backend Integration Setup Guide

This guide explains how to connect the Crowd Monitoring frontend and backend.

## Architecture Overview

```
┌─────────────────────┐
│   React Frontend    │
│  (Cowd_Monitoring)  │
└──────────┬──────────┘
           │ http://localhost:5000
           ▼
┌─────────────────────┐
│   Flask API Server  │
│     (_backend)      │
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│  ML Models (YOLO,   │
│  LSTM, ARIMA, etc)  │
└─────────────────────┘
```

## Prerequisites

- Python 3.10+ (backend)
- Node.js 16+ (frontend)
- Dependencies installed (see below)

## Backend Setup

### 1. Navigate to Backend Directory

```bash
cd _backend
```

### 2. Install Python Dependencies

```bash
pip install -r requirements.txt
```

**Note:** If using Python 3.13, the requirements have been updated to support Python 3.13. If you see warnings about TensorFlow, it's expected as TensorFlow 2.13 doesn't support Python 3.13 yet.

### 3. Start the Flask API Server

```bash
python api.py
```

You should see output like:

```
================================================================================
🚀 Starting Crowd Monitoring API Server
================================================================================
API Running at: http://localhost:5000
Endpoints:
  GET  /api/health - Health check
  GET  /api/stats/summary - Summary statistics
  POST /api/detect/video - Detect crowd in video
  POST /api/density/calculate - Calculate density
  POST /api/forecast/lstm - LSTM forecasting
  POST /api/forecast/arima - ARIMA forecasting
  POST /api/alerts/check - Check for alerts
================================================================================
```

## Frontend Setup

### 1. Navigate to Frontend Directory

```bash
cd Cowd_Monitoring
```

### 2. Install Node Dependencies

```bash
npm install
```

### 3. Configure Backend URL (Optional)

The frontend looks for the backend at `http://localhost:5000` by default.

To use a different URL, edit `.env`:

```env
VITE_API_URL=http://localhost:5000
```

### 4. Start Development Server

```bash
npm run dev
```

The frontend will be available at `http://localhost:5173`

## API Endpoints

### Health Check
```
GET /api/health
```
Returns: Backend status and models availability

### Video Detection
```
POST /api/detect/video
Body: multipart/form-data with 'video' file
Returns: Crowd counts from each frame
```

### Density Calculation
```
POST /api/density/calculate
Body: { "crowd_counts": [100, 120, ...] }
Returns: Density values, statistics, and risk levels
```

### LSTM Forecasting
```
POST /api/forecast/lstm
Body: { "density_series": [...], "forecast_steps": 30 }
Returns: Forecasted density values
```

### ARIMA Forecasting
```
POST /api/forecast/arima
Body: { "density_series": [...], "forecast_steps": 30 }
Returns: Forecasted density values
```

### Alert Detection
```
POST /api/alerts/check
Body: { "current_density": 5.2, "density_trend": [...], "forecast": [...] }
Returns: List of alerts and warnings
```

## Frontend Components

### MonitorDashboard Component
Located at: `src/components/MonitorDashboard.tsx`

Features:
- Backend connection status
- Video file upload
- Real-time analysis
- Crowd density visualization
- Risk level indicators
- Alert notifications

### API Client
Located at: `src/lib/api.ts`

Provides TypeScript-friendly functions to call backend endpoints.

Usage:
```typescript
import api from '@/lib/api';

// Check if backend is running
await api.healthCheck();

// Upload and analyze video
const result = await api.detectVideo(videoFile);

// Calculate density
const density = await api.calculateDensity([100, 120, 130]);

// Forecast crowd density
const forecast = await api.forecastLSTM(densityValues, 30);
```

## Troubleshooting

### Backend Connection Failed
**Problem:** Frontend shows "Cannot connect to backend API"

**Solutions:**
1. Ensure backend server is running: `python api.py`
2. Check if backend is running on port 5000
3. Verify firewall isn't blocking localhost connections
4. Check console for CORS errors (should be handled by backend)

### Video Upload Fails
**Problem:** "Error processing video" message

**Solutions:**
1. Ensure video format is supported (MP4, AVI, MOV)
2. Check disk space in `data/input/` directory
3. Verify video file size isn't too large
4. Check backend logs for detailed error

### Model Loading Issues
**Problem:** "Models not loaded" error

**Solutions:**
1. Wait a few seconds after starting backend (models take time to load)
2. Check if YOLO model files are downloaded
3. Verify sufficient disk space for model files
4. Check Python dependencies are installed correctly

## Development Workflow

### Terminal 1: Backend Server
```bash
cd _backend
python api.py
```

### Terminal 2: Frontend Server
```bash
cd Cowd_Monitoring
npm run dev
```

### Browser
Open `http://localhost:5173` to access the dashboard

## Production Deployment

For production, consider:

1. **Backend:** Deploy Flask app using Gunicorn or uWSGI
2. **Frontend:** Build React app: `npm run build`
3. **API URL:** Update `.env` to production backend URL
4. **CORS:** Modify Flask CORS settings for production domain
5. **Database:** Add persistent storage for results
6. **Authentication:** Add API authentication layer

## Files Changed/Created

### Backend
- `api.py` - Flask API server with all endpoints

### Frontend
- `src/lib/api.ts` - TypeScript API client
- `src/components/MonitorDashboard.tsx` - Dashboard UI component
- `.env` - Environment configuration
- `.env.example` - Example configuration

## Next Steps

1. Test the integration by uploading a video through the dashboard
2. Monitor backend console for processing progress
3. Check frontend for results and alerts
4. Customize alert thresholds in `utils/alert_system.py`
5. Add additional UI components for real-time video streaming
