"""
Visualization Module
Creates plots and charts for crowd monitoring analysis
"""

import matplotlib.pyplot as plt
import seaborn as sns
import numpy as np
from typing import List, Dict
import os

sns.set_style("whitegrid")


class Visualizer:
    def __init__(self, output_dir: str = "data/output"):
        """
        Initialize visualizer

        Args:
            output_dir: Directory to save plots
        """
        self.output_dir = output_dir
        os.makedirs(output_dir, exist_ok=True)

    def plot_crowd_counts(
        self,
        crowd_counts: List[int],
        title: str = "Crowd Count Over Time",
        save_path: str = None,
    ):
        """
        Plot crowd counts over time

        Args:
            crowd_counts: List of people counts
            title: Plot title
            save_path: Path to save plot
        """
        plt.figure(figsize=(12, 5))
        plt.plot(crowd_counts, linewidth=2, color="#2E86AB")
        plt.title(title, fontsize=16, fontweight="bold")
        plt.xlabel("Frame Number", fontsize=12)
        plt.ylabel("Number of People", fontsize=12)
        plt.grid(True, alpha=0.3)

        # Add statistics
        mean_count = np.mean(crowd_counts)
        max_count = max(crowd_counts)
        plt.axhline(
            mean_count, color="green", linestyle="--", label=f"Mean: {mean_count:.1f}"
        )
        plt.axhline(max_count, color="red", linestyle="--", label=f"Max: {max_count}")
        plt.legend()

        plt.tight_layout()

        if save_path:
            plt.savefig(save_path, dpi=300, bbox_inches="tight")
            print(f"   📊 Plot saved: {save_path}")

        plt.show()

    def plot_density_levels(
        self,
        densities: List[float],
        thresholds: Dict[str, float],
        title: str = "Crowd Density and Risk Levels",
        save_path: str = None,
    ):
        """
        Plot crowd density with risk level thresholds

        Args:
            densities: List of density values
            thresholds: Dictionary of density thresholds
            title: Plot title
            save_path: Path to save plot
        """
        plt.figure(figsize=(12, 6))
        plt.plot(densities, linewidth=2, color="#A23B72", label="Density")
        plt.title(title, fontsize=16, fontweight="bold")
        plt.xlabel("Frame Number", fontsize=12)
        plt.ylabel("Density (people/m²)", fontsize=12)

        # Add threshold lines
        colors = {
            "low": "green",
            "moderate": "yellow",
            "high": "orange",
            "critical": "red",
            "danger": "darkred",
        }

        for level, threshold in thresholds.items():
            if level != "low":  # Skip first threshold
                plt.axhline(
                    threshold,
                    color=colors.get(level, "gray"),
                    linestyle="--",
                    alpha=0.7,
                    label=f"{level.title()}: {threshold}",
                )

        plt.legend(loc="upper left")
        plt.grid(True, alpha=0.3)
        plt.tight_layout()

        if save_path:
            plt.savefig(save_path, dpi=300, bbox_inches="tight")
            print(f"   📊 Plot saved: {save_path}")

        plt.show()

    def plot_predictions(
        self,
        historical_data: List[float],
        predictions_lstm: List[float],
        predictions_arima: List[float],
        title: str = "Crowd Prediction Comparison",
        save_path: str = None,
    ):
        """
        Plot historical data with LSTM and ARIMA predictions

        Args:
            historical_data: Historical crowd counts
            predictions_lstm: LSTM predictions
            predictions_arima: ARIMA predictions
            title: Plot title
            save_path: Path to save plot
        """
        plt.figure(figsize=(14, 6))

        # Historical data
        hist_x = list(range(len(historical_data)))
        plt.plot(
            hist_x,
            historical_data,
            linewidth=2,
            color="#2E86AB",
            label="Historical Data",
        )

        # Predictions
        pred_start = len(historical_data)
        pred_x_lstm = list(range(pred_start, pred_start + len(predictions_lstm)))
        pred_x_arima = list(range(pred_start, pred_start + len(predictions_arima)))

        plt.plot(
            pred_x_lstm,
            predictions_lstm,
            linewidth=2,
            color="#F18F01",
            marker="o",
            label="LSTM Prediction",
        )
        plt.plot(
            pred_x_arima,
            predictions_arima,
            linewidth=2,
            color="#C73E1D",
            marker="s",
            label="ARIMA Prediction",
        )

        # Add vertical line at prediction start
        plt.axvline(
            pred_start,
            color="gray",
            linestyle="--",
            alpha=0.5,
            label="Prediction Start",
        )

        plt.title(title, fontsize=16, fontweight="bold")
        plt.xlabel("Frame Number", fontsize=12)
        plt.ylabel("Number of People", fontsize=12)
        plt.legend(loc="best")
        plt.grid(True, alpha=0.3)
        plt.tight_layout()

        if save_path:
            plt.savefig(save_path, dpi=300, bbox_inches="tight")
            print(f"   📊 Plot saved: {save_path}")

        plt.show()

    def plot_model_comparison(
        self,
        metrics_lstm: Dict,
        metrics_arima: Dict,
        title: str = "Model Performance Comparison",
        save_path: str = None,
    ):
        """
        Compare LSTM and ARIMA model performance

        Args:
            metrics_lstm: LSTM metrics dictionary
            metrics_arima: ARIMA metrics dictionary
            title: Plot title
            save_path: Path to save plot
        """
        fig, axes = plt.subplots(1, 2, figsize=(14, 5))

        # Common metrics
        common_metrics = ["mae", "mse", "rmse"]
        lstm_vals = [metrics_lstm.get(m, 0) for m in common_metrics]
        arima_vals = [metrics_arima.get(m, 0) for m in common_metrics]

        # Bar chart
        x = np.arange(len(common_metrics))
        width = 0.35

        axes[0].bar(x - width / 2, lstm_vals, width, label="LSTM", color="#F18F01")
        axes[0].bar(x + width / 2, arima_vals, width, label="ARIMA", color="#C73E1D")
        axes[0].set_xlabel("Metrics")
        axes[0].set_ylabel("Error Value")
        axes[0].set_title("Error Metrics Comparison")
        axes[0].set_xticks(x)
        axes[0].set_xticklabels([m.upper() for m in common_metrics])
        axes[0].legend()
        axes[0].grid(True, alpha=0.3, axis="y")

        # Summary table
        axes[1].axis("tight")
        axes[1].axis("off")

        table_data = [
            ["Metric", "LSTM", "ARIMA"],
            [
                "MAE",
                f"{metrics_lstm.get('mae', 0):.2f}",
                f"{metrics_arima.get('mae', 0):.2f}",
            ],
            [
                "MSE",
                f"{metrics_lstm.get('mse', 0):.2f}",
                f"{metrics_arima.get('mse', 0):.2f}",
            ],
            [
                "RMSE",
                f"{metrics_lstm.get('rmse', 0):.2f}",
                f"{metrics_arima.get('rmse', 0):.2f}",
            ],
        ]

        table = axes[1].table(
            cellText=table_data, cellLoc="center", loc="center", bbox=[0, 0, 1, 1]
        )
        table.auto_set_font_size(False)
        table.set_fontsize(10)
        table.scale(1, 2)

        # Style header row
        for i in range(3):
            table[(0, i)].set_facecolor("#2E86AB")
            table[(0, i)].set_text_props(weight="bold", color="white")

        plt.suptitle(title, fontsize=16, fontweight="bold", y=1.02)
        plt.tight_layout()

        if save_path:
            plt.savefig(save_path, dpi=300, bbox_inches="tight")
            print(f"   📊 Plot saved: {save_path}")

        plt.show()

    def plot_alert_distribution(
        self,
        alert_history: List[Dict],
        title: str = "Alert Level Distribution",
        save_path: str = None,
    ):
        """
        Plot distribution of alert levels

        Args:
            alert_history: List of alert dictionaries
            title: Plot title
            save_path: Path to save plot
        """
        if not alert_history:
            print("No alert history to plot")
            return

        # Count alert levels
        levels = [alert["alert_level"] for alert in alert_history]
        level_counts = {}
        for level in ["low", "moderate", "high", "critical", "danger"]:
            level_counts[level] = levels.count(level)

        # Create pie chart
        plt.figure(figsize=(10, 6))
        colors = ["green", "yellow", "orange", "red", "darkred"]
        plt.pie(
            level_counts.values(),
            labels=level_counts.keys(),
            autopct="%1.1f%%",
            colors=colors,
            startangle=90,
        )
        plt.title(title, fontsize=16, fontweight="bold")
        plt.tight_layout()

        if save_path:
            plt.savefig(save_path, dpi=300, bbox_inches="tight")
            print(f"   📊 Plot saved: {save_path}")

        plt.show()
