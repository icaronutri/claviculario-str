import React, { useRef, useState, useEffect } from 'react';
import { Eraser, Check } from 'lucide-react';

interface SignaturePadProps {
  onSave: (signatureData: string) => void;
  onClear?: () => void;
}

export const SignaturePad: React.FC<SignaturePadProps> = ({ onSave, onClear }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);
  
  // Track signature paths internally as Vector Data
  const paths = useRef<{x:number, y:number}[][]>([]);
  const currentPath = useRef<{x:number, y:number}[]>([]);

  // Resize canvas on mount
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      const parent = canvas.parentElement;
      if (parent) {
        canvas.width = parent.clientWidth;
        canvas.height = 200; // Fixed height
        
        // Context setup
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.strokeStyle = '#000';
          ctx.lineWidth = 2;
          ctx.lineCap = 'round';
        }
      }
    }
  }, []);

  const getPos = (e: any) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    
    // Touch event
    if (e.touches && e.touches.length > 0) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top
      };
    }
    
    // Mouse event
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  };

  const startDrawing = (e: any) => {
    e.preventDefault(); // Prevent scrolling on touch
    setIsDrawing(true);
    const pos = getPos(e);
    
    // Start new vector path
    currentPath.current = [pos];

    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
    }
  };

  const draw = (e: any) => {
    e.preventDefault();
    if (!isDrawing) return;
    
    const pos = getPos(e);
    
    // Add point to vector path
    currentPath.current.push(pos);

    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
      setHasSignature(true);
    }
  };

  const stopDrawing = () => {
    if (isDrawing && currentPath.current.length > 0) {
        // Save the finished path
        paths.current.push(currentPath.current);
        currentPath.current = [];
    }
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      setHasSignature(false);
      
      // Clear vector data
      paths.current = [];
      currentPath.current = [];

      if (onClear) onClear();
    }
  };

  const handleSave = () => {
      // Export as JSON instead of Image
      const signatureJSON = JSON.stringify(paths.current);
      onSave(signatureJSON);
  };

  return (
    <div className="w-full">
      <div className="border-2 border-dashed border-gray-400 rounded-lg bg-white overflow-hidden touch-none relative mb-4">
        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className="w-full block cursor-crosshair"
        />
        <div className="absolute bottom-2 right-2 text-[10px] text-gray-300 pointer-events-none uppercase font-bold">
            ASSINE AQUI
        </div>
      </div>
      
      <div className="flex gap-2">
        <button
            type="button"
            onClick={clearCanvas}
            className="flex-1 py-3 bg-gray-200 text-gray-700 rounded-lg font-bold flex items-center justify-center uppercase"
        >
            <Eraser size={18} className="mr-2" /> LIMPAR
        </button>
        <button
            type="button"
            onClick={handleSave}
            disabled={!hasSignature}
            className={`flex-1 py-3 rounded-lg font-bold flex items-center justify-center text-white uppercase shadow-lg transition-all
                ${hasSignature ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-gray-400 cursor-not-allowed'}`}
        >
            <Check size={18} className="mr-2" /> CONFIRMAR
        </button>
      </div>
    </div>
  );
};