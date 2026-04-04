"""
ARIMA Forecaster Module
Predicts future crowd density using ARIMA statistical model
"""

import numpy as np
import pandas as pd
from statsmodels.tsa.arima.model import ARIMA
from statsmodels.tsa.stattools import adfuller
from typing import List, Tuple
import warnings

warnings.filterwarnings("ignore")


class ARIMAForecaster:
    def __init__(
        self, order: Tuple[int, int, int] = (5, 1, 2), forecast_steps: int = 10
    ):
        """
        Initialize ARIMA forecaster

        Args:
            order: ARIMA order (p, d, q)
                   p: autoregressive order
                   d: differencing order
                   q: moving average order
            forecast_steps: Number of future steps to predict
        """
        self.order = order
        self.forecast_steps = forecast_steps
        self.model = None
        self.model_fit = None
        self.is_trained = False

    def check_stationarity(self, data: List[float]) -> dict:
        """
        Check if time series is stationary using ADF test

        Args:
            data: Time series data

        Returns:
            results: Stationarity test results
        """
        result = adfuller(data)

        return {
            "adf_statistic": result[0],
            "p_value": result[1],
            "is_stationary": result[1] < 0.05,
            "critical_values": result[4],
        }

    def auto_find_order(self, data: List[float]) -> Tuple[int, int, int]:
        """
        Automatically find best ARIMA order using AIC
        (Simplified version - tries a few combinations)

        Args:
            data: Time series data

        Returns:
            best_order: Best (p, d, q) combination
        """
        print("   🔍 Finding optimal ARIMA parameters...")

        best_aic = np.inf
        best_order = self.order

        # Try different combinations
        p_range = range(0, 6)
        d_range = range(0, 3)
        q_range = range(0, 6)

        for p in p_range:
            for d in d_range:
                for q in q_range:
                    try:
                        model = ARIMA(data, order=(p, d, q))
                        model_fit = model.fit()

                        if model_fit.aic < best_aic:
                            best_aic = model_fit.aic
                            best_order = (p, d, q)
                    except:
                        continue

        print(f"   ✅ Best order found: {best_order} (AIC: {best_aic:.2f})")
        return best_order

    def train(self, crowd_counts: List[int], auto_order: bool = False) -> dict:
        """
        Train ARIMA model on crowd count data

        Args:
            crowd_counts: Historical crowd counts
            auto_order: Whether to automatically find best order

        Returns:
            model_info: Model information and statistics
        """
        if len(crowd_counts) < 30:
            raise ValueError("Need at least 30 data points for ARIMA")

        print(f"\n📊 Training ARIMA Model...")
        print(f"   Data points: {len(crowd_counts)}")

        # Convert to pandas Series
        data_series = pd.Series(crowd_counts)

        # Check stationarity
        stationarity = self.check_stationarity(crowd_counts)
        print(f"   Stationarity test (ADF): p-value = {stationarity['p_value']:.4f}")

        # Auto-find order if requested
        if auto_order:
            self.order = self.auto_find_order(crowd_counts)

        print(f"   Using ARIMA order: {self.order}")

        # Fit ARIMA model
        self.model = ARIMA(data_series, order=self.order)
        self.model_fit = self.model.fit()
        self.is_trained = True

        # Model statistics
        print(f"   ✅ Training complete!")
        print(f"   AIC: {self.model_fit.aic:.2f}")
        print(f"   BIC: {self.model_fit.bic:.2f}")

        model_info = {
            "aic": self.model_fit.aic,
            "bic": self.model_fit.bic,
            "order": self.order,
            "is_stationary": stationarity["is_stationary"],
        }

        return model_info

    def predict(self, recent_data: List[float] = None) -> List[float]:
        """
        Predict future crowd counts

        Args:
            recent_data: Recent data (not used in ARIMA, kept for consistency)

        Returns:
            predictions: Predicted future counts
        """
        if not self.is_trained:
            raise ValueError("Model must be trained before prediction")

        # Forecast future values
        forecast = self.model_fit.forecast(steps=self.forecast_steps)

        # Ensure non-negative predictions
        predictions = [max(0, val) for val in forecast.values]

        return predictions

    def get_prediction_intervals(
        self, alpha: float = 0.05
    ) -> Tuple[List[float], List[float]]:
        """
        Get prediction confidence intervals

        Args:
            alpha: Significance level (default 0.05 for 95% CI)

        Returns:
            lower_bound: Lower confidence bound
            upper_bound: Upper confidence bound
        """
        if not self.is_trained:
            raise ValueError("Model must be trained before prediction")

        forecast_result = self.model_fit.get_forecast(steps=self.forecast_steps)
        conf_int = forecast_result.conf_int(alpha=alpha)

        lower_bound = [max(0, val) for val in conf_int.iloc[:, 0].values]
        upper_bound = [max(0, val) for val in conf_int.iloc[:, 1].values]

        return lower_bound, upper_bound

    def evaluate_model(self, train_data: List[float], test_data: List[float]) -> dict:
        """
        Evaluate model performance

        Args:
            train_data: Training dataset
            test_data: Test dataset for evaluation

        Returns:
            metrics: Performance metrics
        """
        # Retrain on training data
        self.train(train_data)

        # Predict
        predictions = self.predict()[: len(test_data)]

        # Calculate metrics
        test_array = np.array(test_data[: len(predictions)])
        pred_array = np.array(predictions)

        mse = np.mean((test_array - pred_array) ** 2)
        mae = np.mean(np.abs(test_array - pred_array))
        rmse = np.sqrt(mse)
        mape = np.mean(np.abs((test_array - pred_array) / (test_array + 1e-10))) * 100

        metrics = {"mse": mse, "mae": mae, "rmse": rmse, "mape": mape}

        return metrics
