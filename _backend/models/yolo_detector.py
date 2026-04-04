"""
YOLOv8 Detection Module
Detects and counts people in video frames
"""

import cv2
import numpy as np
from ultralytics import YOLO
from typing import Tuple, List
import os


class YOLODetector:
    def __init__(self, model_name: str = "yolov8n.pt", conf_threshold: float = 0.5):
        """
        Initialize YOLOv8 detector

        Args:
            model_name: YOLOv8 model variant (yolov8n, yolov8s, yolov8m, etc.)
            conf_threshold: Confidence threshold for detection
        """
        print(f"Loading YOLOv8 model: {model_name}")
        self.model = YOLO(model_name)
        self.conf_threshold = conf_threshold
        self.person_class_id = 0  # COCO dataset class ID for 'person'

    def detect_people(self, frame: np.ndarray) -> Tuple[int, List, np.ndarray]:
        """
        Detect people in a single frame

        Args:
            frame: Input image frame

        Returns:
            count: Number of people detected
            boxes: List of bounding boxes [(x1, y1, x2, y2), ...]
            annotated_frame: Frame with detection boxes drawn
        """
        # Run YOLOv8 inference
        results = self.model(frame, conf=self.conf_threshold, verbose=False)

        # Extract detections
        people_count = 0
        boxes = []

        for result in results:
            for box in result.boxes:
                # Check if detection is a person
                if int(box.cls[0]) == self.person_class_id:
                    people_count += 1
                    # Get bounding box coordinates
                    x1, y1, x2, y2 = box.xyxy[0].cpu().numpy()
                    boxes.append((int(x1), int(y1), int(x2), int(y2)))

        # Annotate frame
        annotated_frame = results[0].plot()

        return people_count, boxes, annotated_frame

    def process_video(
        self, video_path: str, output_path: str = None, display: bool = True
    ) -> List[int]:
        """
        Process entire video and return crowd counts per frame

        Args:
            video_path: Path to input video
            output_path: Path to save annotated video (optional)
            display: Whether to display video during processing

        Returns:
            crowd_counts: List of people counts per frame
        """
        if not os.path.exists(video_path):
            raise FileNotFoundError(f"Video file not found: {video_path}")

        cap = cv2.VideoCapture(video_path)

        # Get video properties
        fps = int(cap.get(cv2.CAP_PROP_FPS))
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

        print(f"\n📹 Video Info:")
        print(f"   Resolution: {width}x{height}")
        print(f"   FPS: {fps}")
        print(f"   Total Frames: {total_frames}")

        # Initialize video writer if output path provided
        writer = None
        if output_path:
            fourcc = cv2.VideoWriter_fourcc(*"mp4v")
            writer = cv2.VideoWriter(output_path, fourcc, fps, (width, height))

        crowd_counts = []
        frame_num = 0

        print("\n🔍 Processing video...")

        while cap.isOpened():
            ret, frame = cap.read()
            if not ret:
                break

            # Detect people
            count, boxes, annotated_frame = self.detect_people(frame)
            crowd_counts.append(count)

            # Add frame info to display
            cv2.putText(
                annotated_frame,
                f"People Count: {count}",
                (10, 30),
                cv2.FONT_HERSHEY_SIMPLEX,
                1,
                (0, 255, 0),
                2,
            )
            cv2.putText(
                annotated_frame,
                f"Frame: {frame_num}/{total_frames}",
                (10, 70),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.7,
                (255, 255, 255),
                2,
            )

            # Write to output video
            if writer:
                writer.write(annotated_frame)

            # Display frame
            if display:
                cv2.imshow("Crowd Detection", annotated_frame)
                if cv2.waitKey(1) & 0xFF == ord("q"):
                    break

            frame_num += 1

            # Progress indicator
            if frame_num % 30 == 0:
                print(f"   Processed {frame_num}/{total_frames} frames...")

        # Cleanup
        cap.release()
        if writer:
            writer.release()
        cv2.destroyAllWindows()

        print(f"\n✅ Processing complete!")
        print(f"   Total frames processed: {len(crowd_counts)}")
        print(f"   Average crowd count: {np.mean(crowd_counts):.1f}")
        print(f"   Max crowd count: {max(crowd_counts)}")

        return crowd_counts
