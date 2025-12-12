import React, { useState } from 'react';
import { Vehicle, VehicleStatus, StatusColors, StatusLabels, ServiceTeam } from '../types';
import { dbService } from '../services/db';
import { User, LayoutGrid, ArrowLeft, ShowerHead, Shield, Calendar, Clock, Lock, CheckCircle, XCircle, AlertTriangle, LogOut, LogIn, Crown } from 'lucide-react';

interface MonitorViewProps {
  vehicles: Vehicle[];
  lastSync?: Date | null;
  serviceTeam?: ServiceTeam;
  onClose?: () => void;
}

export const MonitorView: React.FC<MonitorViewProps> = ({ vehicles, lastSync, serviceTeam, onClose }) => {
  const [showValidationPanel, setShowValidationPanel] = useState(false);
  
  // Sort: SOLICITADO primeiro, depois por Número do Claviculário
  const sortedVehicles = [...vehicles].sort((a, b) => {
    const isASolicited = a.status === VehicleStatus.SOLICITADO;
    const isBSolicited = b.status === VehicleStatus.SOLICITADO;

    if (isASolicited && !isBSolicited) return -1;
    if (!isASolicited && isBSolicited) return 1;

    return a.clavicularioNumber.localeCompare(b.clavicularioNumber, undefined, { numeric: true });
  });

  const pendingApprovals = vehicles.filter(v => v.status === VehicleStatus.SOLICITADO);
  const todayStr = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });

  const handleApprove = async (vehicle: Vehicle) => {
      try {
          const nowISO = new Date().toISOString();
          
          if (vehicle.keyOut) {
              await dbService.updateVehicleStatus(
                  vehicle.id, vehicle.prefix,
                  {
                      status: VehicleStatus.DISPONIVEL, // VOLTA A FICAR VERDE
                      keyOut: false,
                      keyWith: '',
                      lastEntry: nowISO,
                      currentMission: '',
                      currentDestination: ''
                  },
                  { action: 'DEVOLUCAO', responsible: serviceTeam?.sgt || 'ADMIN', description: `DEVOLUÇÃO CONFIRMADA PELO MONITOR.` }
              );
          } else {
              await dbService.updateVehicleStatus(
                  vehicle.id, vehicle.prefix,
                  {
                      status: VehicleStatus.MISSAO, // FICA AMARELO
                      keyOut: true,
                      lastExit: nowISO
                  },
                  { action: 'LIBERACAO', responsible: serviceTeam?.sgt || 'ADMIN', description: `LIBERAÇÃO DE SAÍDA PARA: ${vehicle.keyWith}.` }
              );
          }
      } catch (error) { alert("ERRO AO LIBERAR"); }
  };

  const handleReject = async (vehicle: Vehicle) => {
      try {
          const previousStatus = vehicle.keyOut ? VehicleStatus.MISSAO : VehicleStatus.DISPONIVEL;
          await dbService.updateVehicleStatus(
              vehicle.id, vehicle.prefix,
              { status: previousStatus },
              { action: 'REJEICAO', responsible: serviceTeam?.sgt || 'ADMIN', description: `SOLICITAÇÃO NEGADA PARA: ${vehicle.keyWith}.` }
          );
      } catch (error) { alert("ERRO AO REJEITAR"); }
  };

  if (vehicles.length === 0) {
      return (
        <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center p-4">
            <LayoutGrid size={80} className="text-slate-700 mb-6" />
            <h1 className="text-4xl font-black tracking-tight text-slate-500 text-center uppercase">AGUARDANDO CADASTRO</h1>
            <button onClick={() => onClose ? onClose() : window.location.reload()} className="mt-8 px-6 py-2 bg-slate-800 hover:bg-slate-700 rounded-full flex items-center text-sm font-medium transition-colors uppercase">
                <ArrowLeft size={16} className="mr-2" /> Voltar ao Painel Principal
            </button>
        </div>
      );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white p-4 font-sans relative flex flex-col">
      {/* Header Summary */}
      <div className="mb-6 bg-slate-800 rounded-xl border border-slate-700 shadow-2xl p-6 relative">
        
        {/* Botão de Voltar (Seta) */}
        {onClose && (
            <button 
                onClick={onClose}
                className="absolute top-6 left-6 p-3 bg-slate-700 hover:bg-slate-600 rounded-full text-white transition-all shadow-lg border border-slate-600 group z-50"
                title="VOLTAR PARA O SISTEMA"
            >
                <ArrowLeft size={28} className="group-hover:-translate-x-1 transition-transform" />
            </button>
        )}

        <div className="flex flex-col items-center justify-center mb-8 border-b border-slate-700/50 pb-6">
            <h1 className="text-4xl lg:text-5xl font-black tracking-tight text-slate-300 uppercase mb-4 text-center flex items-center gap-4">
                MONITORAMENTO DE FROTA
                {pendingApprovals.length > 0 && (
                     <span className="flex h-6 w-6 relative">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-6 w-6 bg-orange-500"></span>
                    </span>
                )}
            </h1>
            
            <div className="flex flex-wrap justify-center gap-4 lg:gap-8 text-lg font-bold bg-slate-900/50 px-8 py-3 rounded-full border border-slate-700/50 shadow-inner">
                <div className="flex items-center"><span className="w-4 h-4 bg-green-600 rounded-full mr-3 border border-white/20"></span> DISPONÍVEL</div>
                <div className="flex items-center"><span className="w-4 h-4 bg-yellow-400 rounded-full mr-3 border border-white/20"></span> MISSÃO (AMARELO)</div>
                <div className="flex items-center"><span className="w-4 h-4 bg-orange-600 rounded-full mr-3 animate-ping border border-white/20"></span> SOLICITADO (LARANJA)</div>
                <div className="flex items-center"><span className="w-4 h-4 bg-red-600 rounded-full mr-3 border border-white/20"></span> MANUTENÇÃO</div>
                <div className="flex items-center"><span className="w-4 h-4 bg-blue-600 rounded-full mr-3 border border-white/20"></span> LAVAGEM</div>
            </div>
        </div>

        <div className="flex flex-col xl:flex-row justify-between items-center gap-6 w-full">
            <div className="flex-1 flex justify-center xl:justify-start w-full xl:w-auto">
                 {lastSync && (
                    <div className="text-center xl:text-left">
                        <p className="text-xs text-slate-500 font-bold uppercase mb-1 flex items-center justify-center xl:justify-start"><Clock size={14} className="mr-2 text-red-600"/> ÚLTIMA ATUALIZAÇÃO</p>
                        <p className="text-6xl lg:text-7xl font-black text-red-600 font-mono tracking-wider drop-shadow-lg leading-none">
                            {lastSync.toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit', second:'2-digit'})}
                        </p>
                    </div>
                )}
            </div>

            <div className="flex-shrink-0 bg-slate-950 px-10 py-5 rounded-2xl border-2 border-slate-700 shadow-[0_0_20px_rgba(0,0,0,0.4)] flex flex-col items-center min-w-[350px]">
                 <div className="flex items-center text-amber-500 mb-2">
                    <Shield size={24} className="mr-2" />
                    <span className="text-sm font-bold uppercase tracking-[0.2em]">SARGENTO DE DIA</span>
                </div>
                <p className="text-4xl lg:text-5xl font-black uppercase text-white tracking-wide text-center leading-none">
                    {serviceTeam?.sgt || 'NÃO DEFINIDO'}
                </p>
            </div>

            <div className="flex-1 flex justify-center xl:justify-end w-full xl:w-auto">
                <div className="text-center xl:text-right">
                    <p className="text-xs text-slate-500 font-bold uppercase mb-1 flex items-center justify-center xl:justify-end"><Calendar size={14} className="mr-2 text-indigo-400"/> DATA ATUAL</p>
                    <div className="flex items-baseline justify-center xl:justify-end text-slate-200">
                         {/* Exibindo a data completa com o mesmo tamanho */}
                         <span className="text-6xl lg:text-7xl font-black tracking-tighter leading-none">{todayStr}</span>
                    </div>
                </div>
            </div>
        </div>
      </div>

      {/* Vehicles Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 mb-10 flex-grow">
        {sortedVehicles.map((vehicle) => {
            const statusColor = StatusColors[vehicle.status];
            const isAvailable = vehicle.status === VehicleStatus.DISPONIVEL;
            const isWashing = vehicle.status === VehicleStatus.LAVAGEM;
            const isSolicited = vehicle.status === VehicleStatus.SOLICITADO;
            const isMission = vehicle.status === VehicleStatus.MISSAO || vehicle.status === VehicleStatus.CHAVE_FORA;

            // --- LÓGICA DE CONTRASTE CRÍTICA ---
            // Se for MISSÃO (Amarelo) -> Texto PRETO
            // Se for SOLICITADO (Laranja) -> Texto BRANCO
            // Se for OUTROS -> Texto BRANCO
            const isYellowBg = isMission;
            
            const textColor = isYellowBg ? 'text-black' : 'text-white';
            const subTextColor = isYellowBg ? 'text-gray-900' : 'text-white/90';
            const badgeBg = isYellowBg ? 'bg-black/10 border-black/20 text-black' : 'bg-black/30 border-white/20 text-white';
            const iconColor = isYellowBg ? 'text-black' : 'text-white';
            const missionText = isYellowBg ? 'text-gray-800' : 'text-white/80';

            const solicitationType = isSolicited ? (vehicle.keyOut ? 'DEVOLUÇÃO' : 'SAÍDA') : null;

            return (
                <div 
                    key={vehicle.id} 
                    className={`relative rounded-xl overflow-hidden flex flex-col shadow-2xl transition-all duration-500 ${statusColor} 
                    ${isSolicited ? 'scale-105 z-10 ring-8 ring-orange-500 ring-opacity-80 animate-pulse shadow-[0_0_50px_rgba(249,115,22,0.6)]' : ''}`}
                >
                    {/* Position Badge */}
                    <div className={`absolute top-0 right-0 p-3 rounded-bl-2xl border-l border-b backdrop-blur-sm ${badgeBg}`}>
                        <span className="text-3xl font-black">{vehicle.clavicularioNumber}</span>
                    </div>

                    <div className="p-6 flex flex-col h-full justify-between min-h-[220px]">
                        <div>
                            <span className={`inline-block px-2 py-1 rounded text-xs font-bold uppercase mb-2 ${badgeBg}`}>
                                {vehicle.type}
                            </span>
                            <h2 className={`text-5xl font-black tracking-tighter mb-1 ${textColor}`}>
                                {vehicle.prefix}
                            </h2>
                            <h3 className={`text-lg font-bold truncate ${subTextColor}`}>
                                {vehicle.name}
                            </h3>
                        </div>

                        <div className={`mt-4 pt-4 border-t ${isYellowBg ? 'border-black/10' : 'border-white/20'}`}>
                            {isAvailable ? (
                                <div className="text-white font-bold text-lg flex items-center">
                                    <span className="mr-2">🔑</span> CHAVE NO QUADRO
                                </div>
                            ) : (
                                <div className="space-y-1">
                                    {isWashing ? (
                                        <div className="flex items-center text-white font-bold text-2xl animate-pulse">
                                            <ShowerHead className="w-10 h-10 mr-3" /> LAVAGEM
                                        </div>
                                    ) : isSolicited ? (
                                         <div className="flex flex-col text-white">
                                            <span className="font-bold text-lg bg-black/40 px-3 py-2 rounded mb-1 text-center animate-bounce flex items-center justify-center border border-white/20 shadow-lg">
                                                {solicitationType === 'SAÍDA' ? <LogOut size={20} className="mr-2"/> : <LogIn size={20} className="mr-2"/>}
                                                PEDIDO DE {solicitationType}
                                            </span>
                                            <span className="text-sm font-bold bg-black/20 rounded p-1 text-center">{vehicle.keyWith}</span>
                                        </div>
                                    ) : (
                                        <>
                                            <div className={`flex items-center font-black text-xl truncate ${textColor}`}>
                                                <User className={`w-6 h-6 mr-2 shrink-0 ${iconColor}`} />
                                                {vehicle.keyWith}
                                            </div>
                                            {vehicle.currentMission && (
                                                <div className={`text-sm truncate uppercase font-bold mt-1 ${missionText}`}>
                                                    {vehicle.currentMission}
                                                </div>
                                            )}
                                        </>
                                    )}
                                    
                                    {vehicle.lastExit && !isSolicited && (
                                        <div className={`flex items-center text-sm font-bold mt-2 p-1 rounded w-fit ${isYellowBg ? 'bg-black/10 text-black' : 'bg-black/20 text-white'}`}>
                                            <Clock className="w-4 h-4 mr-1" />
                                            {new Date(vehicle.lastExit).toLocaleString('pt-BR', {day: '2-digit', month: '2-digit', hour: '2-digit', minute:'2-digit'})}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                    
                    <div className={`py-2 text-center font-black uppercase tracking-widest text-sm ${isYellowBg ? 'bg-black/10 text-black' : 'bg-black/20 text-white'}`}>
                        {StatusLabels[vehicle.status]}
                    </div>
                </div>
            );
        })}
      </div>

      {/* FOOTER CREDITS */}
      <div className="w-full py-6 mt-4 flex flex-col items-center justify-center text-slate-600 opacity-60 hover:opacity-100 transition-opacity duration-500 cursor-default select-none">
            <p className="text-[10px] lg:text-xs font-bold tracking-[0.2em] uppercase mb-1">
                CRIADO E DESENVOLVIDO POR 2S SEM ÍCARO E 3S SEM MAGANHA
            </p>
            <div className="flex items-center gap-3">
                <span className="h-px w-6 bg-slate-700"></span>
                <p className="text-[10px] font-black tracking-[0.25em] flex items-start text-amber-600/80">
                    BY UM LEÃO POR DIA <span className="text-[8px] ml-0.5 -mt-0.5">®</span>
                </p>
                <span className="h-px w-6 bg-slate-700"></span>
            </div>
      </div>

      {/* Painel de Validação */}
      {showValidationPanel && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[60] flex items-center justify-center p-6">
              <div className="bg-slate-900 rounded-2xl shadow-2xl w-full max-w-5xl border border-slate-700 overflow-hidden flex flex-col max-h-[90vh]">
                  <div className="p-6 border-b border-slate-700 flex justify-between items-center bg-slate-800">
                      <div>
                          <h2 className="text-2xl font-black uppercase text-orange-500 flex items-center"><Shield className="mr-3" /> CENTRAL DE LIBERAÇÃO</h2>
                          <p className="text-slate-400 text-sm font-bold mt-1">AUTORIZAÇÃO DE SAÍDAS E DEVOLUÇÕES</p>
                      </div>
                      <button onClick={() => setShowValidationPanel(false)} className="p-2 hover:bg-white/10 rounded-full transition-colors"><XCircle size={32} className="text-slate-400 hover:text-white" /></button>
                  </div>

                  <div className="p-6 overflow-y-auto flex-1">
                      {pendingApprovals.length === 0 ? (
                          <div className="flex flex-col items-center justify-center py-20 text-slate-500">
                              <CheckCircle size={64} className="mb-4 opacity-50" />
                              <h3 className="text-xl font-bold uppercase">NENHUMA SOLICITAÇÃO</h3>
                          </div>
                      ) : (
                          <div className="space-y-4">
                              {pendingApprovals.map(v => {
                                  const isReturn = v.keyOut === true;
                                  return (
                                    <div key={v.id} className="bg-slate-800 rounded-xl p-6 border border-slate-700 flex flex-col lg:flex-row lg:items-center justify-between shadow-lg">
                                        <div className="flex-1 mb-4 lg:mb-0">
                                            <div className="flex items-center mb-2">
                                                <span className={`text-white text-xs font-bold px-2 py-1 rounded mr-3 animate-pulse flex items-center ${isReturn ? 'bg-green-600' : 'bg-orange-600'}`}>
                                                    {isReturn ? 'DEVOLUÇÃO' : 'SAÍDA'} PENDENTE
                                                </span>
                                                <span className="text-sm text-slate-400 font-mono">{new Date().toLocaleTimeString()}</span>
                                            </div>
                                            <h3 className="text-3xl font-black text-white mb-1">{v.prefix} <span className="text-lg font-medium text-slate-400 ml-2">{v.name}</span></h3>
                                            <p className="text-lg font-bold text-orange-400 mt-2">{v.keyWith}</p>
                                        </div>
                                        <div className="flex space-x-3 lg:ml-6">
                                            <button onClick={() => handleReject(v)} className="px-6 py-4 bg-red-900/50 hover:bg-red-700 text-red-200 border border-red-800 rounded-lg font-bold flex flex-col items-center justify-center transition-all min-w-[120px]">
                                                <XCircle size={24} className="mb-1" /> NEGAR
                                            </button>
                                            <button onClick={() => handleApprove(v)} className={`px-6 py-4 text-white rounded-lg font-bold flex flex-col items-center justify-center shadow-lg transition-all min-w-[200px] transform hover:scale-105 ${isReturn ? 'bg-green-600 hover:bg-green-500' : 'bg-orange-600 hover:bg-orange-500'}`}>
                                                {isReturn ? <><LogIn size={24} className="mb-1" /> RECEBER CHAVE</> : <><LogOut size={24} className="mb-1" /> LIBERAR SAÍDA</>}
                                            </button>
                                        </div>
                                    </div>
                                  );
                              })}
                          </div>
                      )}
                  </div>
              </div>
          </div>
      )}
      
      {/* Botão Flutuante de Validação */}
      <div className="fixed bottom-4 right-4 z-50">
          <button 
            onClick={() => setShowValidationPanel(true)}
            className={`p-4 rounded-full transition-all duration-300 backdrop-blur-sm border relative shadow-2xl flex items-center ${pendingApprovals.length > 0 ? 'bg-orange-600 hover:bg-orange-700 text-white border-orange-400 animate-pulse scale-110' : 'bg-slate-800/50 text-white/30 hover:text-white border-white/10'}`}
          >
              {pendingApprovals.length > 0 ? <Shield size={24} /> : <Lock size={20} />}
              {pendingApprovals.length > 0 && <span className="ml-3 font-black text-lg">LIBERAR ({pendingApprovals.length})</span>}
          </button>
      </div>
    </div>
  );
};