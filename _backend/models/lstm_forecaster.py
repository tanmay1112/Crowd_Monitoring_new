"""
LSTM Forecaster Module
Predicts future crowd density using LSTM neural network
"""

import numpy as np
from sklearn.preprocessing import MinMaxScaler
from typing import Tuple, List
import warnings

warnings.filterwarnings("ignore")

# Try to import TensorFlow - if not available, create a dummy class
try:
    from tensorflow import keras
    from tensorflow.keras.models import Sequential
    from tensorflow.keras.layers import LSTM, Dense, Dropout
    TENSORFLOW_AVAILABLE = True
except ImportError:
    TENSORFLOW_AVAILABLE = False
    # Create dummy classes for when TensorFlow is not available
    keras = None
    Sequential = None
    LSTM = None
    Dense = None
    Dropout = None


class LSTMForecaster:
    def __init__(self, lookback: int = 30, forecast_steps: int = 10):
        """
        Initialize LSTM forecaster

        Args:
            lookback: Number of past time steps to use for prediction
            forecast_steps: Number of future steps to predict
        """
        if not TENSORFLOW_AVAILABLE:
            raise ImportError("TensorFlow is not available. LSTM forecasting requires TensorFlow.")
        
        self.lookback = lookback
        self.forecast_steps = forecast_steps
        self.model = None
        self.scaler = MinMaxScaler(feature_range=(0, 1))
        self.is_trained = False

    def create_model(self, input_shape: Tuple[int, int]) -> Sequential:
        """
        Create LSTM model architecture

        Args:
            input_shape: Shape of input data (lookback, features)

        Returns:
            model: Compiled LSTM model
        """
        model = Sequential(
            [
                LSTM(50, return_sequences=True, input_shape=input_shape),
                Dropout(0.2),
                LSTM(50, return_sequences=False),
                Dropout(0.2),
                Dense(25),
                Dense(1),
            ]
        )

        model.compile(optimizer="adam", loss="mean_squared_error", metrics=["mae"])
        return model

    def prepare_data(self, data: List[float]) -> Tuple[np.ndarray, np.ndarray]:
        """
        Prepare time series data for LSTM training

        Args:
            data: Time series data

        Returns:
            X: Input sequences
            y: Target values
        """
        # Normalize data
        data_array = np.array(data).reshape(-1, 1)
        scaled_data = self.scaler.fit_transform(data_array)

        X, y = [], []
        for i in range(self.lookback, len(scaled_data)):
            X.append(scaled_data[i - self.lookback : i, 0])
            y.append(scaled_data[i, 0])

        X, y = np.array(X), np.array(y)
        X = np.reshape(X, (X.shape[0], X.shape[1], 1))

        return X, y

    def train(
        self,
        crowd_counts: List[int],
        epochs: int = 50,
        batch_size: int = 32,
        verbose: int = 0,
    ) -> dict:
        """
        Train LSTM model on crowd count data

        Args:
            crowd_counts: Historical crowd counts
            epochs: Number of training epochs
            batch_size: Training batch size
            verbose: Verbosity level

        Returns:
            history: Training history
        """
        if len(crowd_counts) < self.lookback + 10:
            raise ValueError(f"Need at least {self.lookback + 10} data points to train")

        print(f"\n🧠 Training LSTM Model...")
        print(f"   Lookback window: {self.lookback} frames")
        print(f"   Training samples: {len(crowd_counts)}")

        # Prepare training data
        X_train, y_train = self.prepare_data(crowd_counts)

        # Create and train model
        self.model = self.create_model((X_train.shape[1], 1))

        history = self.model.fit(
            X_train,
            y_train,
            epochs=epochs,
            batch_size=batch_size,
            validation_split=0.1,
            verbose=verbose,
        )

        self.is_trained = True

        final_loss = history.history["loss"][-1]
        final_mae = history.history["mae"][-1]

        print(f"   ✅ Training complete!")
        print(f"   Final Loss: {final_loss:.4f}")
        print(f"   Final MAE: {final_mae:.4f}")

        return history.history

    def predict(self, recent_data: List[float]) -> List[float]:
        """
        Predict future crowd counts

        Args:
            recent_data: Recent crowd count history (at least lookback length)

        Returns:
            predictions: Predicted future counts
        """
        if not self.is_trained:
            raise ValueError("Model must be trained before prediction")

        if len(recent_data) < self.lookback:
            raise ValueError(f"Need at least {self.lookback} recent data points")

        # Use last lookback points
        input_data = recent_data[-self.lookback :]

        # Normalize
        input_array = np.array(input_data).reshape(-1, 1)
        scaled_input = self.scaler.transform(input_array)

        predictions = []
        current_input = scaled_input.copy()

        # Predict future steps
        for _ in range(self.forecast_steps):
            # Reshape for prediction
            X_pred = current_input[-self.lookback :].reshape(1, self.lookback, 1)

            # Predict next value
            pred_scaled = self.model.predict(X_pred, verbose=0)

            # Inverse transform
            pred = self.scaler.inverse_transform(pred_scaled)[0, 0]
            predictions.append(max(0, pred))  # Ensure non-negative

            # Update input for next prediction
            current_input = np.vstack([current_input, pred_scaled])

        return predictions

    def evaluate_model(self, test_data: List[float]) -> dict:
        """
        Evaluate model performance on test data

        Args:
            test_data: Test dataset

        Returns:
            metrics: Performance metrics
        """
        if not self.is_trained:
            raise ValueError("Model must be trained before evaluation")

        X_test, y_test = self.prepare_data(test_data)

        # Make predictions
        predictions = self.model.predict(X_test, verbose=0)

        # Inverse transform
        y_test_inv = self.scaler.inverse_transform(y_test.reshape(-1, 1))
        pred_inv = self.scaler.inverse_transform(predictions)

        # Calculate metrics
        mse = np.mean((y_test_inv - pred_inv) ** 2)
        mae = np.mean(np.abs(y_test_inv - pred_inv))
        rmse = np.sqrt(mse)

        metrics = {"mse": mse, "mae": mae, "rmse": rmse}

        return metrics
