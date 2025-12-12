import React, { useState } from 'react';
import { dbService } from '../services/db';
import { ServiceTeam } from '../types';
import { X, Save, Shield, User } from 'lucide-react';

interface ServiceTeamModalProps {
  currentTeam: ServiceTeam;
  onClose: () => void;
  onUpdate: () => void;
}

export const ServiceTeamModal: React.FC<ServiceTeamModalProps> = ({ currentTeam, onClose, onUpdate }) => {
  const [sgtName, setSgtName] = useState(currentTeam.sgt);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
        const nameUpper = sgtName.toUpperCase();
        
        // 1. Salvar no banco
        await dbService.updateServiceTeam({
            sgt: nameUpper,
            fiscal: '' 
        });
        
        // 2. Alerta (bloqueante)
        alert(`BOM SERVIÇO, ${nameUpper}!`);
        
        // 3. Atualizar dados no App
        onUpdate();
        
        // 4. Fechar Modal
        onClose();
    } catch (err: any) {
        alert("ERRO AO SALVAR EQUIPE: " + (err.message || 'Desconhecido'));
    } finally {
        setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="bg-slate-800 text-white p-4 flex justify-between items-center">
            <h2 className="text-xl font-bold flex items-center uppercase">
                <Shield className="mr-2" /> ESCALA DE SERVIÇO (HOJE)
            </h2>
            <button onClick={onClose} className="hover:bg-slate-700 p-1 rounded-full transition-colors">
                <X size={24} />
            </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
            <div className="space-y-4">
                <div className="bg-blue-50 p-3 rounded text-blue-800 text-xs font-bold uppercase mb-4 border border-blue-100">
                    DEFINA QUEM ASSUME O SERVIÇO HOJE. ESSA INFORMAÇÃO APARECERÁ NO MONITOR E NOS RELATÓRIOS.
                </div>

                <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1 uppercase">SARGENTO DE DIA</label>
                    <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <User size={18} className="text-gray-400" />
                        </div>
                        <input 
                            required
                            type="text" 
                            placeholder="EX: 3º SGT SILVA"
                            className="pl-10 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 p-3 border uppercase font-bold"
                            value={sgtName}
                            onChange={(e) => setSgtName(e.target.value.toUpperCase())}
                        />
                    </div>
                </div>
            </div>

            <button
                type="submit"
                disabled={loading}
                className="w-full flex justify-center items-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none disabled:opacity-50 uppercase transition-all transform active:scale-95"
            >
                {loading ? 'SALVANDO...' : (
                    <>
                        <Save size={18} className="mr-2" />
                        ATUALIZAR E ASSUMIR SERVIÇO
                    </>
                )}
            </button>
        </form>
      </div>
    </div>
  );
};