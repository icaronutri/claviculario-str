import React, { useState } from 'react';
import { Vehicle, VehicleStatus } from '../types';
import { dbService } from '../services/db';
import { SignaturePad } from './SignaturePad';
import { X, User, ShieldCheck, ArrowRight, Loader2, PenTool, ClipboardList, MapPin, Wrench, ShowerHead, CarFront } from 'lucide-react';

interface ActionModalProps {
  vehicle: Vehicle;
  action: 'TAKE' | 'RETURN' | 'ARCHIVE' | 'REACTIVATE';
  onClose: (success?: boolean) => void;
  occupiedPositions?: Set<string>;
}

export const ActionModal: React.FC<ActionModalProps> = ({ vehicle, action, onClose }) => {
  // Steps: 1 = Form Data, 2 = Signature
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  // Form States
  const [name, setName] = useState('');
  const [saram, setSaram] = useState('');
  
  // States específicos de Retirada
  const [takeType, setTakeType] = useState<VehicleStatus>(VehicleStatus.MISSAO);
  const [mission, setMission] = useState('');
  const [destination, setDestination] = useState('');
  
  // State de Arquivamento
  const [observations, setObservations] = useState('');

  const isTake = action === 'TAKE';
  const isReturn = action === 'RETURN';
  const isArchive = action === 'ARCHIVE';
  const isReactivate = action === 'REACTIVATE';

  // Configuração de Cores e Textos
  let headerColor = 'bg-indigo-600';
  let title = 'RETIRADA DE VIATURA';
  let subTitle = 'PREENCHA OS DADOS';

  if (isTake) {
      if (takeType === VehicleStatus.MISSAO) headerColor = 'bg-indigo-600';
      if (takeType === VehicleStatus.MANUTENCAO) headerColor = 'bg-red-600';
      if (takeType === VehicleStatus.LAVAGEM) headerColor = 'bg-blue-600';
  } else if (isReturn) {
    headerColor = 'bg-green-600';
    title = 'DEVOLUÇÃO DE VIATURA';
    subTitle = 'CONFIRMAÇÃO DE RETORNO';
  } else if (isArchive) {
    headerColor = 'bg-slate-700';
    title = 'ARQUIVAR VIATURA';
    subTitle = 'BAIXA PATRIMONIAL / TRANSFERÊNCIA';
  } else if (isReactivate) {
    headerColor = 'bg-blue-600';
    title = 'REATIVAR VIATURA';
    subTitle = 'RETORNO À OPERAÇÃO';
  }

  const handleNextStep = (e: React.FormEvent) => {
      e.preventDefault();
      setStep(2);
  };

  const handleFinalSubmit = async (signatureData: string) => {
      setSubmitting(true);
      try {
          const nowISO = new Date().toISOString();
          const responsibleFull = `${name.toUpperCase()} - ${saram}`;
          
          if (isTake) {
              // Define a Ação do Log baseada no Tipo
              let logAction: any = 'RETIRADA';
              if (takeType === VehicleStatus.MANUTENCAO) logAction = 'MANUTENCAO';
              if (takeType === VehicleStatus.LAVAGEM) logAction = 'LAVAGEM';

              await dbService.updateVehicleStatus(
                  vehicle.id, vehicle.prefix,
                  {
                      status: takeType, // Define se fica Amarelo (Missão), Vermelho (Manut) ou Azul (Lavagem)
                      keyOut: true,
                      keyWith: responsibleFull,
                      currentMission: mission.toUpperCase(),
                      currentDestination: destination.toUpperCase(),
                      lastExit: nowISO
                  },
                  {
                      action: logAction,
                      responsible: responsibleFull,
                      description: `[KIOSK] SAÍDA: ${destination.toUpperCase()} | MOTIVO: ${mission.toUpperCase()}`,
                      signatureJson: signatureData
                  }
              );
          } else if (isReturn) {
              await dbService.updateVehicleStatus(
                  vehicle.id, vehicle.prefix,
                  {
                      status: VehicleStatus.DISPONIVEL,
                      keyOut: false,
                      keyWith: '',
                      currentMission: '',
                      currentDestination: '',
                      lastEntry: nowISO
                  },
                  {
                      action: 'DEVOLUCAO',
                      responsible: responsibleFull,
                      description: `[KIOSK] DEVOLUÇÃO REALIZADA.`,
                      signatureJson: signatureData
                  }
              );
          } else if (isArchive) {
              await dbService.updateVehicleStatus(
                  vehicle.id, vehicle.prefix,
                  {
                      status: VehicleStatus.BAIXADA,
                      keyOut: false,
                      keyWith: '',
                      observations: observations.toUpperCase()
                  },
                  {
                      action: 'ARQUIVAMENTO',
                      responsible: responsibleFull,
                      description: `[KIOSK] ARQUIVADO: ${observations.toUpperCase()}`,
                      signatureJson: signatureData
                  }
              );
          } else if (isReactivate) {
              await dbService.updateVehicleStatus(
                  vehicle.id, vehicle.prefix,
                  {
                      status: VehicleStatus.DISPONIVEL,
                      keyOut: false,
                      currentMission: '',
                      currentDestination: ''
                  },
                  {
                      action: 'REATIVACAO',
                      responsible: responsibleFull,
                      description: `[KIOSK] VIATURA REATIVADA.`,
                      signatureJson: signatureData
                  }
              );
          }

          onClose(true); // Sucesso
      } catch (error) {
          alert("Erro ao salvar: " + error);
          setSubmitting(false);
      }
  };

  return (
    <div className="fixed inset-0 bg-black/90 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col relative h-auto max-h-[90vh]">
        
        {/* Header */}
        <div className={`w-full ${headerColor} text-white p-5 flex justify-between items-center shrink-0 transition-colors duration-300`}>
            <div>
                <h2 className="text-xl font-black uppercase flex items-center tracking-wider">
                    <ShieldCheck className="mr-2" /> {title}
                </h2>
                <span className="text-xs font-bold opacity-80 uppercase tracking-wide">{vehicle.prefix} - {vehicle.name}</span>
            </div>
            <button onClick={() => onClose(false)} className="hover:bg-white/20 p-1 rounded-full transition-colors">
                <X size={28} />
            </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto">
            
            {/* STEP 1: DADOS */}
            {step === 1 && (
                <form onSubmit={handleNextStep} className="space-y-4">
                    
                    {/* Seção de Identificação */}
                    <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 mb-4">
                        <h3 className="text-sm font-black text-slate-700 uppercase mb-3 flex items-center">
                            <User size={16} className="mr-2 text-indigo-500" /> QUEM ESTÁ REALIZANDO A AÇÃO?
                        </h3>
                        <div className="grid grid-cols-1 gap-3">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Nome de Guerra</label>
                                <input 
                                    autoFocus
                                    required 
                                    type="text" 
                                    placeholder="EX: SD FULANO" 
                                    className="w-full p-3 border rounded font-bold uppercase focus:ring-2 focus:ring-indigo-500 outline-none"
                                    value={name}
                                    onChange={e => setName(e.target.value.toUpperCase())}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">SARAM</label>
                                <input 
                                    required 
                                    type="tel" 
                                    maxLength={7}
                                    placeholder="1234567" 
                                    className="w-full p-3 border rounded font-bold uppercase focus:ring-2 focus:ring-indigo-500 outline-none tracking-widest"
                                    value={saram}
                                    onChange={e => setSaram(e.target.value.replace(/\D/g, ''))}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Seção Específica para RETIRADA (Take) */}
                    {isTake && (
                         <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                            <h3 className="text-sm font-black text-slate-700 uppercase mb-3 flex items-center">
                                <ClipboardList size={16} className="mr-2 text-indigo-500" /> DADOS DA SAÍDA
                            </h3>
                            
                            <div className="space-y-3">
                                {/* SELETOR DE TIPO (CRÍTICO) */}
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">TIPO DE SAÍDA</label>
                                    <div className="grid grid-cols-3 gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setTakeType(VehicleStatus.MISSAO)}
                                            className={`p-2 rounded border text-xs font-bold flex flex-col items-center justify-center transition-all ${takeType === VehicleStatus.MISSAO ? 'bg-indigo-600 text-white border-indigo-600 shadow-md' : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'}`}
                                        >
                                            <CarFront size={20} className="mb-1" />
                                            MISSÃO
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setTakeType(VehicleStatus.MANUTENCAO)}
                                            className={`p-2 rounded border text-xs font-bold flex flex-col items-center justify-center transition-all ${takeType === VehicleStatus.MANUTENCAO ? 'bg-red-600 text-white border-red-600 shadow-md' : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'}`}
                                        >
                                            <Wrench size={20} className="mb-1" />
                                            MANUTENÇÃO
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setTakeType(VehicleStatus.LAVAGEM)}
                                            className={`p-2 rounded border text-xs font-bold flex flex-col items-center justify-center transition-all ${takeType === VehicleStatus.LAVAGEM ? 'bg-blue-600 text-white border-blue-600 shadow-md' : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'}`}
                                        >
                                            <ShowerHead size={20} className="mb-1" />
                                            LAVAGEM
                                        </button>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Destino</label>
                                    <div className="relative">
                                        <MapPin size={16} className="absolute top-3 left-3 text-gray-400"/>
                                        <input 
                                            required 
                                            type="text" 
                                            placeholder="LOCAL DE DESTINO" 
                                            className="w-full pl-10 p-3 border rounded font-bold uppercase focus:ring-2 focus:ring-indigo-500 outline-none"
                                            value={destination}
                                            onChange={e => setDestination(e.target.value.toUpperCase())}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Descrição da Missão / Serviço</label>
                                    <input 
                                        required 
                                        type="text" 
                                        placeholder="EX: RONDA, TROCA DE ÓLEO, DUCHA..." 
                                        className="w-full p-3 border rounded font-bold uppercase focus:ring-2 focus:ring-indigo-500 outline-none"
                                        value={mission}
                                        onChange={e => setMission(e.target.value.toUpperCase())}
                                    />
                                </div>
                            </div>
                         </div>
                    )}

                    {isArchive && (
                        <div>
                             <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Motivo do Arquivamento</label>
                             <textarea 
                                required 
                                className="w-full p-3 border rounded font-bold uppercase focus:ring-2 focus:ring-indigo-500 outline-none"
                                value={observations}
                                onChange={e => setObservations(e.target.value.toUpperCase())}
                             />
                        </div>
                    )}

                    <div className="pt-4">
                        <button 
                            type="submit" 
                            className={`w-full py-4 rounded-xl text-white font-black text-lg shadow-lg flex items-center justify-center transform active:scale-95 transition-all ${headerColor}`}
                        >
                            AVANÇAR PARA ASSINATURA <ArrowRight className="ml-2" />
                        </button>
                    </div>
                </form>
            )}

            {/* STEP 2: ASSINATURA */}
            {step === 2 && (
                <div className="space-y-4">
                    <div className="text-center mb-2">
                        <div className="inline-block p-3 bg-gray-100 rounded-full mb-2">
                             <PenTool size={32} className="text-gray-500" />
                        </div>
                        <h3 className="text-lg font-black text-slate-800 uppercase">COLETE A ASSINATURA</h3>
                        <p className="text-xs font-bold text-gray-500">RESPONSÁVEL: {name}</p>
                    </div>

                    <div className="bg-white border-2 border-dashed border-slate-300 rounded-xl p-1">
                        {submitting ? (
                            <div className="h-[200px] flex flex-col items-center justify-center">
                                <Loader2 size={48} className="animate-spin text-indigo-600 mb-4" />
                                <span className="font-bold text-gray-500 animate-pulse">PROCESSANDO...</span>
                            </div>
                        ) : (
                            <SignaturePad onSave={handleFinalSubmit} />
                        )}
                    </div>

                    {!submitting && (
                        <button 
                            onClick={() => setStep(1)}
                            className="w-full py-3 text-gray-500 font-bold text-xs hover:bg-gray-100 rounded transition-colors uppercase"
                        >
                            VOLTAR E CORRIGIR DADOS
                        </button>
                    )}
                </div>
            )}

        </div>
      </div>
    </div>
  );
};