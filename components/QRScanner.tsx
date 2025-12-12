import React, { useEffect, useRef, useState } from 'react';
import { Camera, XCircle } from 'lucide-react';

interface QRScannerProps {
  onScanSuccess: (decodedText: string) => void;
  onClose: () => void;
}

export const QRScanner: React.FC<QRScannerProps> = ({ onScanSuccess, onClose }) => {
  const [error, setError] = useState<string | null>(null);
  const scannerRef = useRef<any>(null);

  useEffect(() => {
    // Inicializa o scanner quando o componente monta
    const startScanner = async () => {
      try {
        // @ts-ignore - A biblioteca é carregada globalmente no index.html
        if (!window.Html5QrcodeScanner) {
          setError("Biblioteca de Scanner não carregada.");
          return;
        }

        // @ts-ignore
        scannerRef.current = new window.Html5QrcodeScanner(
          "reader",
          { 
            fps: 10, 
            qrbox: { width: 250, height: 250 },
            aspectRatio: 1.0,
            showTorchButtonIfSupported: true
          },
          /* verbose= */ false
        );

        scannerRef.current.render(
          (decodedText: string) => {
            // Sucesso
            scannerRef.current.clear();
            onScanSuccess(decodedText);
          },
          (errorMessage: string) => {
            // Erro de leitura (comum enquanto procura), ignoramos para não poluir
          }
        );

      } catch (err: any) {
        setError("Erro ao iniciar câmera: " + err.message);
      }
    };

    // Pequeno delay para garantir renderização do ID 'reader'
    const timer = setTimeout(startScanner, 100);

    return () => {
      clearTimeout(timer);
      if (scannerRef.current) {
        try {
          scannerRef.current.clear();
        } catch (e) {
          console.error("Erro ao limpar scanner", e);
        }
      }
    };
  }, [onScanSuccess]);

  return (
    <div className="flex flex-col items-center justify-center p-4 bg-black rounded-lg text-white">
      <h3 className="text-lg font-bold mb-4 flex items-center uppercase text-center">
        <Camera className="mr-2 text-yellow-400" />
        ESCANEIE O QR CODE DO CHECKLIST
      </h3>
      
      <div id="reader" className="w-full max-w-[300px] bg-white text-black rounded overflow-hidden"></div>
      
      {error && (
        <div className="mt-4 text-red-400 text-xs font-bold text-center">
          {error}
        </div>
      )}

      <p className="mt-4 text-xs text-gray-400 text-center uppercase">
        APONTE A CÂMERA PARA O QR CODE FIXADO NA PAREDE OU NA VIATURA PARA LIBERAR O FORMULÁRIO.
      </p>

      <button 
        onClick={onClose}
        className="mt-6 text-sm text-gray-400 underline hover:text-white"
      >
        CANCELAR
      </button>
    </div>
  );
};