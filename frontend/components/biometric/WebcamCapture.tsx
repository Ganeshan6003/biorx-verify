"use client";

import { useRef, useState, useCallback } from "react";
import Webcam from "react-webcam";
import { Camera, CameraOff, RefreshCw, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";

interface WebcamCaptureProps {
  onCapture: (blob: Blob) => void;
  capturing?: boolean;
  status?: string;
}

export function WebcamCapture({ onCapture, capturing, status }: WebcamCaptureProps) {
  const webcamRef = useRef<Webcam>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const startCamera = () => {
    setCameraError(null);
    setCapturedImage(null);
    setCameraOn(true);
  };

  const stopCamera = () => {
    setCameraOn(false);
    setCapturedImage(null);
  };

  const capture = useCallback(async () => {
    if (!webcamRef.current) return;
    const imageSrc = webcamRef.current.getScreenshot();
    if (!imageSrc) {
      setCameraError("Failed to capture image. Please try again.");
      return;
    }
    setCapturedImage(imageSrc);
    // Convert base64 to Blob
    const res = await fetch(imageSrc);
    const blob = await res.blob();
    onCapture(blob);
  }, [onCapture]);

  const retake = () => {
    setCapturedImage(null);
  };

  return (
    <div className="space-y-3">
      {/* Camera viewport */}
      <div className="relative mx-auto w-full max-w-sm aspect-video bg-slate-900 rounded-xl overflow-hidden">
        {cameraOn && !capturedImage && (
          <Webcam
            ref={webcamRef}
            audio={false}
            screenshotFormat="image/jpeg"
            videoConstraints={{ facingMode: "user", width: 480, height: 360 }}
            className="absolute inset-0 w-full h-full object-cover"
            onUserMediaError={(err) => {
              setCameraError(
                "Camera access denied or unavailable. Check browser permissions."
              );
              setCameraOn(false);
            }}
          />
        )}
        {capturedImage && (
          <img
            src={capturedImage}
            alt="Captured face"
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        {!cameraOn && !capturedImage && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 gap-3">
            <CameraOff className="h-10 w-10" />
            <p className="text-sm">Camera is off</p>
          </div>
        )}
        {/* Face guide overlay */}
        {cameraOn && !capturedImage && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="h-40 w-32 rounded-full border-2 border-blue-400 border-dashed opacity-70" />
          </div>
        )}
        {/* Status indicator */}
        {status && (
          <div className="absolute bottom-2 left-2 right-2">
            <div className="rounded bg-black/60 px-2 py-1 text-xs text-white text-center">
              {status}
            </div>
          </div>
        )}
      </div>

      {cameraError && (
        <Alert level="error">{cameraError}</Alert>
      )}

      {/* Controls */}
      <div className="flex justify-center gap-3 flex-wrap">
        {!cameraOn && !capturedImage && (
          <Button onClick={startCamera} variant="default">
            <Camera className="h-4 w-4" />
            Start Camera
          </Button>
        )}
        {cameraOn && !capturedImage && (
          <>
            <Button onClick={capture} loading={capturing} variant="success">
              <Camera className="h-4 w-4" />
              Capture
            </Button>
            <Button onClick={stopCamera} variant="outline">
              <CameraOff className="h-4 w-4" />
              Stop
            </Button>
          </>
        )}
        {capturedImage && (
          <>
            <div className="flex items-center gap-2 text-sm text-green-700 font-medium">
              <CheckCircle className="h-4 w-4 text-green-600" />
              Image captured
            </div>
            <Button onClick={retake} variant="outline" size="sm">
              <RefreshCw className="h-3.5 w-3.5" />
              Retake
            </Button>
          </>
        )}
      </div>

      <p className="text-center text-xs text-gray-400">
        Position face within the oval guide. Ensure good lighting and look directly at the camera.
      </p>
    </div>
  );
}
