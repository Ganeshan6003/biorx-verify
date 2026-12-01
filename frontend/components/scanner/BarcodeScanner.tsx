"use client";

import { useEffect, useRef, useState } from "react";
import { Scan, ScanLine, X, Keyboard } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";

interface BarcodeScannerProps {
  onScan: (barcode: string) => void;
  disabled?: boolean;
}

export function BarcodeScanner({ onScan, disabled }: BarcodeScannerProps) {
  const [scanning, setScanning] = useState(false);
  const [manualInput, setManualInput] = useState("");
  const [showManual, setShowManual] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const scannerRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!scanning) return;

    let scanner: any;

    const initScanner = async () => {
      try {
        const { Html5QrcodeScanner } = await import("html5-qrcode");
        scanner = new Html5QrcodeScanner(
          "qr-scanner-region",
          {
            fps: 10,
            qrbox: { width: 250, height: 150 },
            supportedScanTypes: [0, 1], // QR + barcode
          },
          false
        );
        scannerRef.current = scanner;
        scanner.render(
          (decodedText: string) => {
            scanner.clear();
            setScanning(false);
            onScan(decodedText);
          },
          (err: string) => {
            // Scan errors are expected while searching — ignore unless critical
          }
        );
      } catch (err) {
        setScanError(
          "Camera scanner unavailable. Use manual barcode entry below."
        );
        setScanning(false);
        setShowManual(true);
      }
    };

    initScanner();

    return () => {
      if (scanner) {
        try {
          scanner.clear();
        } catch {}
      }
    };
  }, [scanning, onScan]);

  const startScan = () => {
    setScanError(null);
    setScanning(true);
  };

  const stopScan = () => {
    if (scannerRef.current) {
      try {
        scannerRef.current.clear();
      } catch {}
    }
    setScanning(false);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    onScan(manualInput.trim());
    setManualInput("");
    setShowManual(false);
  };

  return (
    <div className="space-y-3">
      {!scanning && (
        <div className="flex gap-2 flex-wrap">
          <Button
            onClick={startScan}
            disabled={disabled}
            variant="default"
          >
            <Scan className="h-4 w-4" />
            Start Camera Scanner
          </Button>
          <Button
            onClick={() => setShowManual(!showManual)}
            disabled={disabled}
            variant="outline"
          >
            <Keyboard className="h-4 w-4" />
            Enter Barcode Manually
          </Button>
        </div>
      )}

      {scanning && (
        <div className="space-y-2">
          <div className="relative">
            <div
              id="qr-scanner-region"
              ref={containerRef}
              className="rounded-xl overflow-hidden"
            />
            <div className="absolute top-2 right-2">
              <Button size="sm" variant="destructive" onClick={stopScan}>
                <X className="h-3.5 w-3.5" />
                Stop
              </Button>
            </div>
          </div>
          <p className="text-xs text-gray-500 text-center flex items-center justify-center gap-1">
            <ScanLine className="h-3.5 w-3.5" />
            Point camera at medication barcode or QR code
          </p>
        </div>
      )}

      {showManual && (
        <form onSubmit={handleManualSubmit} className="flex gap-2">
          <Input
            placeholder="Enter barcode value (e.g. BARCODE-AMOX-500)"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            className="flex-1"
          />
          <Button type="submit" variant="default" disabled={!manualInput.trim()}>
            Submit
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setShowManual(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </form>
      )}

      {scanError && <Alert level="warning">{scanError}</Alert>}
    </div>
  );
}
