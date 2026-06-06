
import React, { useState, useEffect, useRef } from 'react';
import { X, ScanBarcode, Camera, RefreshCw, Volume2, VolumeX } from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import { useTranslation } from 'react-i18next';
import { motion } from 'motion/react';
import { playBeep } from '../services/audio';

interface DraggableScannerProps {
  onClose: () => void;
  onScan: (barcode: string) => void;
  title?: string;
}

export const DraggableScanner: React.FC<DraggableScannerProps> = ({ onClose, onScan, title }) => {
  const { t } = useTranslation();
  const [position, setPosition] = useState({ x: 20, y: 80 });
  const [size, setSize] = useState({ width: 300, height: 400 });
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  
  const nodeRef = useRef<HTMLDivElement>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [cameras, setCameras] = useState<any[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  // Drag & Resize Handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (nodeRef.current) {
        const rect = nodeRef.current.getBoundingClientRect();
        
        // Resize handle check (bottom-right 20px)
        if (e.clientX > rect.right - 20 && e.clientY > rect.bottom - 20) {
            setIsResizing(true);
            setDragOffset({ x: e.clientX - rect.width, y: e.clientY - rect.height });
            return;
        }

        // Drag header check
        if (e.clientY - rect.top < 40) {
            setDragOffset({ x: e.clientX - rect.left, y: e.clientY - rect.top });
            setIsDragging(true);
        }
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (nodeRef.current) {
        const rect = nodeRef.current.getBoundingClientRect();
        const touch = e.touches[0];

        // Resize
        if (touch.clientX > rect.right - 30 && touch.clientY > rect.bottom - 30) {
            setIsResizing(true);
            setDragOffset({ x: touch.clientX - rect.width, y: touch.clientY - rect.height });
            return;
        }

        // Drag
        if (touch.clientY - rect.top < 40) {
            setDragOffset({ x: touch.clientX - rect.left, y: touch.clientY - rect.top });
            setIsDragging(true);
        }
    }
  };

  useEffect(() => {
    const handleUp = () => {
        setIsDragging(false);
        setIsResizing(false);
    };
    const handleMove = (e: any) => {
      const clientX = e.clientX || e.touches?.[0]?.clientX;
      const clientY = e.clientY || e.touches?.[0]?.clientY;

      if (isDragging) {
        setPosition({ x: clientX - dragOffset.x, y: clientY - dragOffset.y });
      } else if (isResizing) {
        setSize({ 
            width: Math.max(250, clientX - dragOffset.x), 
            height: Math.max(300, clientY - dragOffset.y) 
        });
      }
    };

    if (isDragging || isResizing) {
      document.addEventListener('mousemove', handleMove);
      document.addEventListener('mouseup', handleUp);
      document.addEventListener('touchmove', handleMove, { passive: false });
      document.addEventListener('touchend', handleUp);
    }
    return () => {
      document.removeEventListener('mousemove', handleMove);
      document.removeEventListener('mouseup', handleUp);
      document.removeEventListener('touchmove', handleMove);
      document.removeEventListener('touchend', handleUp);
    };
  }, [isDragging, isResizing, dragOffset]);

  // Scanner Logic
  useEffect(() => {
    let mounted = true;
    
    setIsInitializing(true);
    Html5Qrcode.getCameras().then(devices => {
      if (mounted) {
        if (devices && devices.length > 0) {
          setCameras(devices);
          // Prefer back camera if available (usually contains "back" or is last in list)
          const backCamera = devices.find(d => d.label.toLowerCase().includes('back')) || devices[devices.length - 1];
          setSelectedCameraId(backCamera.id);
        } else {
          setScanError('no_camera_found');
        }
        setIsInitializing(false);
      }
    }).catch(err => {
      if (mounted) {
        console.error('Error getting cameras', err);
        setScanError('camera_permission_denied');
        setIsInitializing(false);
      }
    });

    return () => {
      mounted = false;
      if (scannerRef.current && scannerRef.current.isScanning) {
        scannerRef.current.stop().catch(console.error);
      }
    };
  }, []);

  const lastScannedRef = useRef<{ code: string, time: number } | null>(null);

  const handleScan = (decodedText: string) => {
    const now = Date.now();
    if (lastScannedRef.current?.code === decodedText && now - lastScannedRef.current.time < 2000) {
      return;
    }
    lastScannedRef.current = { code: decodedText, time: now };
    if (!isMuted) playBeep();
    onScan(decodedText);
  };

  const startScanning = async (cameraId: string) => {
    if (isTransitioning) return;
    setIsTransitioning(true);
    setScanError(null);

    try {
      // 1. Cleanup existing instance if any
      if (scannerRef.current) {
        try {
          if (scannerRef.current.isScanning) {
            await scannerRef.current.stop();
          }
        } catch (e) {
          console.warn('Silent stop error during restart', e);
        }
        scannerRef.current = null;
      }

      // 2. Hardware "Cool-Down" & DOM Cleanup
      await new Promise(resolve => setTimeout(resolve, 800));
      const readerElement = document.getElementById("reader");
      if (readerElement) {
        readerElement.innerHTML = ""; // Force clear internals
      }

      // 3. Fresh Instance
      const html5QrCode = new Html5Qrcode("reader");
      scannerRef.current = html5QrCode;

      const config = {
        fps: 20,
        qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
           // Ensure the scan box is horizontal but doesn't exceed screen limits
           const width = Math.max(Math.min(viewfinderWidth * 0.85, 320), 100);
           const height = Math.max(Math.min(viewfinderHeight * 0.35, 120), 60);
           return { width: Math.floor(width), height: Math.floor(height) };
        },
        // Remove strict aspectRatio to avoid NotReadableError and letterboxing issues
      };

      await html5QrCode.start(
        cameraId,
        config,
        (decodedText) => {
          handleScan(decodedText);
        },
        () => {}
      );
      
      setIsScanning(true);
    } catch (err: any) {
      console.error('CRITICAL: Scanner failed to start', err);
      setIsScanning(false);
      
      const errorMsg = err?.toString() || '';
      if (errorMsg.includes('NotReadableError') || errorMsg.includes('hardware error') || errorMsg.includes('start video source')) {
        setScanError('camera_hardware_error');
      } else if (errorMsg.includes('NotAllowedError') || errorMsg.includes('Permission denied')) {
        setScanError('camera_permission_denied');
      } else {
        setScanError('scanner_start_failed');
      }
    } finally {
      setIsTransitioning(false);
    }
  };

  const stopScanning = async () => {
    if (!scannerRef.current || isTransitioning) return;
    setIsTransitioning(true);

    try {
      if (scannerRef.current.isScanning) {
        await scannerRef.current.stop();
      }
      setIsScanning(false);
      
      // Cleanup DOM manually to be safe
      const readerElement = document.getElementById("reader");
      if (readerElement) readerElement.innerHTML = "";
    } catch (err) {
      console.error('Failed to stop scanner', err);
    } finally {
      setIsTransitioning(false);
    }
  };

  useEffect(() => {
    if (selectedCameraId && !isScanning) {
      startScanning(selectedCameraId);
    }
  }, [selectedCameraId]);

  return (
    <div 
      ref={nodeRef}
      onMouseDown={handleMouseDown}
      onTouchStart={handleTouchStart}
      style={{ 
        position: 'fixed', 
        left: position.x, 
        top: position.y,
        width: size.width,
        height: size.height,
        zIndex: 1000,
        touchAction: 'none' 
      }}
      className="bg-[#17181a] rounded-[24px] overflow-hidden shadow-2xl border border-slate-700 animate-in fade-in zoom-in duration-200 flex flex-col"
    >
      {/* Header */}
      <div className="h-10 px-4 flex justify-between items-center cursor-move text-slate-400 border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-2">
            <ScanBarcode size={16} className="text-blue-500" />
            <span className="text-[10px] font-bold uppercase tracking-wider">{title || t('scanner')}</span>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => setIsMuted(!isMuted)} className="p-1.5 hover:text-white transition-colors">
            {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <button onClick={onClose} className="p-1.5 hover:bg-red-500 hover:text-white rounded-full transition-colors">
              <X size={16} />
          </button>
        </div>
      </div>

      {/* Scanner View */}
      <div className="flex-1 bg-[#0b0c0d] relative overflow-hidden group flex items-center justify-center">
        <style>
          {`
            #reader video {
              object-fit: cover !important;
              width: 100% !important;
              height: 100% !important;
            }
            #reader {
              border: none !important;
              display: flex !important;
              align-items: center !important;
              justify-content: center !important;
            }
          `}
        </style>
        <div id="reader" className="w-full h-full"></div>
        
        {/* Scanning Overlay Animation */}
        {isScanning && (
          <div className="absolute inset-0 pointer-events-none z-10">
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[80%] h-[40%] border-2 border-white/30 rounded-lg">
                <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-red-500"></div>
                <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-red-500"></div>
                <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-red-500"></div>
                <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-red-500"></div>
            </div>
            {/* Animated Laser Line */}
            <motion.div 
               animate={{ top: ['30%', '70%', '30%'] }}
               transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
               className="absolute left-[10%] right-[10%] h-0.5 bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)] z-20"
            />
          </div>
        )}

        {(!isScanning && !scanError) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center animate-pulse">
            <RefreshCw className="text-blue-500 mb-2 animate-spin" size={24} />
            <p className="text-slate-400 text-xs">
              {isInitializing ? t('searching_cameras') : t('loading_camera')}
            </p>
          </div>
        )}
        {scanError && (
          <div className="absolute inset-0 bg-slate-900/90 flex flex-col items-center justify-center p-6 text-center z-20">
            <div className="w-12 h-12 bg-red-500/20 rounded-full flex items-center justify-center mb-4">
              <Camera className="text-red-500" size={24} />
            </div>
            <h4 className="text-white text-sm font-bold mb-2">
              {t('camera_error') || 'Camera Error'}
            </h4>
            <p className="text-slate-400 text-xs mb-6">
              {t(scanError) || scanError}
            </p>
            <div className="flex gap-2">
              <button 
                onClick={() => {
                  setScanError(null);
                  if (selectedCameraId) startScanning(selectedCameraId);
                }}
                className="bg-blue-600 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-blue-500 transition-all active:scale-95 flex items-center gap-2"
              >
                <RefreshCw size={14} />
                {t('retry') || 'Retry'}
              </button>
              <button 
                onClick={onClose}
                className="bg-slate-700 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-slate-600 transition-all active:scale-95"
              >
                {t('close') || 'Close'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="p-3 grid grid-cols-2 gap-2 bg-[#17181a] shrink-0">
        <button 
          onClick={() => isScanning ? stopScanning() : selectedCameraId && startScanning(selectedCameraId)}
          className={`flex items-center justify-center gap-2 p-2 rounded-xl text-[10px] font-bold transition-all active:scale-95 ${
            isScanning ? 'bg-red-500 text-white' : 'bg-green-600 text-white'
          }`}
        >
          <Camera size={12} />
          {isScanning ? (t('stop') || 'Stop') : (t('start') || 'Start')}
        </button>
        
        <select 
          value={selectedCameraId || ''}
          onChange={(e) => setSelectedCameraId(e.target.value)}
          className="bg-slate-800 text-white text-[9px] p-2 rounded-xl border border-slate-700 outline-none focus:border-blue-500"
        >
          {cameras.map(camera => (
            <option key={camera.id} value={camera.id}>
              {camera.label || `Camera ${cameras.indexOf(camera) + 1}`}
            </option>
          ))}
          {cameras.length === 0 && <option value="">{t('no_camera') || 'No Camera'}</option>}
        </select>
      </div>
      
      <div className="px-4 pb-2 text-center shrink-0">
        <p className="text-[9px] text-slate-500">
          {t('scan_hint') || 'Position barcode inside target box'}
        </p>
      </div>

      {/* Resize Handle */}
      <div className="absolute bottom-1 right-1 w-4 h-4 cursor-nwse-resize flex items-end justify-end p-0.5 opacity-30 hover:opacity-100">
        <div className="w-1.5 h-1.5 bg-slate-400 rounded-full mb-0.5 mr-0.5"></div>
      </div>
    </div>
  );
};
