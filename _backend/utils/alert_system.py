"""
Alert System Module
Generates risk alerts based on density levels and predictions
"""

from typing import List, Dict
from datetime import datetime


class AlertSystem:
    def __init__(self):
        """Initialize alert system with risk thresholds"""
        self.alert_levels = {
            "low": {"color": "green", "priority": 0},
            "moderate": {"color": "yellow", "priority": 1},
            "high": {"color": "orange", "priority": 2},
            "critical": {"color": "red", "priority": 3},
            "danger": {"color": "darkred", "priority": 4},
        }

        self.alert_messages = {
            "low": "Normal crowd levels. No action required.",
            "moderate": "Moderate crowd density. Monitor situation.",
            "high": "High crowd density detected. Prepare crowd control measures.",
            "critical": "⚠️ CRITICAL: Very high density! Deploy crowd management immediately.",
            "danger": "🚨 DANGER: STAMPEDE RISK! Emergency intervention required!",
        }

        self.alert_history = []

    def generate_alert(
        self,
        current_density: float,
        density_level: str,
        predicted_densities: List[float] = None,
        predicted_levels: List[str] = None,
    ) -> Dict:
        """
        Generate alert based on current and predicted conditions

        Args:
            current_density: Current crowd density
            density_level: Current risk level
            predicted_densities: Predicted future densities
            predicted_levels: Predicted future risk levels

        Returns:
            alert: Alert information dictionary
        """
        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

        # Check if prediction indicates worsening situation
        trend = "stable"
        if predicted_densities and len(predicted_densities) > 0:
            avg_predicted = sum(predicted_densities) / len(predicted_densities)
            if avg_predicted > current_density * 1.2:
                trend = "increasing"
            elif avg_predicted < current_density * 0.8:
                trend = "decreasing"

        # Escalate alert if trend is increasing
        alert_level = density_level
        if trend == "increasing" and density_level in ["high", "critical"]:
            priority_levels = list(self.alert_levels.keys())
            current_idx = priority_levels.index(density_level)
            if current_idx < len(priority_levels) - 1:
                alert_level = priority_levels[current_idx + 1]

        # Create alert
        alert = {
            "timestamp": timestamp,
            "current_density": round(current_density, 2),
            "density_level": density_level,
            "alert_level": alert_level,
            "trend": trend,
            "priority": self.alert_levels[alert_level]["priority"],
            "color": self.alert_levels[alert_level]["color"],
            "message": self.alert_messages[alert_level],
            "predicted_densities": predicted_densities,
            "requires_action": alert_level in ["critical", "danger"],
        }

        # Add to history
        self.alert_history.append(alert)

        return alert

    def should_notify(self, alert: Dict) -> bool:
        """
        Determine if alert should trigger notification

        Args:
            alert: Alert dictionary

        Returns:
            notify: Whether to send notification
        """
        # Always notify for critical and danger levels
        if alert["alert_level"] in ["critical", "danger"]:
            return True

        # Notify for high level with increasing trend
        if alert["alert_level"] == "high" and alert["trend"] == "increasing":
            return True

        return False

    def get_recommendations(self, alert: Dict) -> List[str]:
        """
        Get recommended actions based on alert level

        Args:
            alert: Alert dictionary

        Returns:
            recommendations: List of recommended actions
        """
        recommendations = []

        if alert["alert_level"] == "low":
            recommendations = [
                "Continue normal operations",
                "Maintain regular monitoring",
            ]
        elif alert["alert_level"] == "moderate":
            recommendations = [
                "Increase monitoring frequency",
                "Alert security personnel",
                "Prepare crowd control resources",
            ]
        elif alert["alert_level"] == "high":
            recommendations = [
                "Deploy additional security personnel",
                "Set up barriers and crowd flow control",
                "Activate public announcement system",
                "Coordinate with emergency services",
            ]
        elif alert["alert_level"] == "critical":
            recommendations = [
                "🚨 Implement immediate crowd dispersal measures",
                "Stop entry of new people",
                "Open additional exit routes",
                "Alert emergency medical services",
                "Activate emergency protocols",
            ]
        elif alert["alert_level"] == "danger":
            recommendations = [
                "🚨🚨 EMERGENCY: Execute stampede prevention protocol",
                "Immediately halt all crowd movement",
                "Deploy all available security personnel",
                "Call emergency services (police, ambulance)",
                "Make emergency announcements to calm crowd",
                "Clear alternative evacuation routes",
            ]

        return recommendations

    def print_alert(self, alert: Dict):
        """
        Print formatted alert to console

        Args:
            alert: Alert dictionary
        """
        print("\n" + "=" * 70)
        print(f"🚨 CROWD MONITORING ALERT - {alert['timestamp']}")
        print("=" * 70)
        print(f"Current Density: {alert['current_density']} people/m²")
        print(f"Risk Level: {alert['density_level'].upper()}")
        print(f"Alert Level: {alert['alert_level'].upper()}")
        print(f"Trend: {alert['trend'].upper()}")
        print(f"Priority: {alert['priority']}/4")
        print("-" * 70)
        print(f"Message: {alert['message']}")

        if alert["requires_action"]:
            print("\n⚠️ IMMEDIATE ACTION REQUIRED!")
            print("\nRecommended Actions:")
            for i, rec in enumerate(self.get_recommendations(alert), 1):
                print(f"  {i}. {rec}")

        print("=" * 70 + "\n")
