import React from 'react';
import { Vehicle, VehicleStatus, StatusColors, StatusLabels, VehicleType } from '../types';
import { Car, Truck, Bike, Bus, Ambulance, Info, Key, User, MapPin, Archive, RefreshCw, Building2, Pencil, Tractor, Hammer, ShowerHead, Clock, AlertCircle, LogOut } from 'lucide-react';

interface VehicleCardProps {
  vehicle: Vehicle;
  onTakeKey: (vehicle: Vehicle) => void;
  onReturnKey: (vehicle: Vehicle) => void;
  onToggleArchive: (vehicle: Vehicle) => void;
  onEdit: (vehicle: Vehicle) => void;
}

const TypeIcon = ({ type, colorClass }: { type: VehicleType, colorClass: string }) => {
  const props = { className: `w-8 h-8 ${colorClass}` };
  switch (type) {
    case VehicleType.MOTO: return <Bike {...props} />;
    case VehicleType.CAMINHAO: return <Truck {...props} />;
    case VehicleType.CAMINHONETE: return <Truck {...props} />;
    case VehicleType.ONIBUS: return <Bus {...props} />;
    case VehicleType.AMBULANCIA: return <Ambulance {...props} />;
    case VehicleType.TRATOR:
    case VehicleType.GIRO_ZERO: return <Tractor {...props} />;
    case VehicleType.IMPLEMENTO: return <Hammer {...props} />;
    default: return <Car {...props} />;
  }
};

export const VehicleCard: React.FC<VehicleCardProps> = ({ vehicle, onTakeKey, onReturnKey, onToggleArchive, onEdit }) => {
  const statusColor = StatusColors[vehicle.status];
  const isAvailable = vehicle.status === VehicleStatus.DISPONIVEL;
  const isKeyOut = vehicle.keyOut;
  const isArchived = vehicle.status === VehicleStatus.BAIXADA;
  const isWashing = vehicle.status === VehicleStatus.LAVAGEM;
  const isSolicited = vehicle.status === VehicleStatus.SOLICITADO;
  const isMission = vehicle.status === VehicleStatus.MISSAO || vehicle.status === VehicleStatus.CHAVE_FORA;

  // Lógica de Contraste
  // Se for Missão (Amarelo) -> Texto Preto
  // Se for Outro (Verde, Vermelho, Azul, Laranja) -> Texto Branco
  const isYellowBg = isMission;
  
  const textColor = isYellowBg ? 'text-black' : 'text-white';
  const subTextColor = isYellowBg ? 'text-gray-800' : 'text-white/90';
  const iconColor = isYellowBg ? 'text-black' : 'text-white';
  const badgeBg = isYellowBg ? 'bg-black/10 border-black/20 text-black' : 'bg-white/20 border-white/30 text-white';
  const editBtnBg = isYellowBg ? 'bg-black/10 hover:bg-black/20 text-black' : 'bg-white/20 hover:bg-white/40 text-white';

  return (
    <div className={`relative overflow-hidden rounded-xl shadow-lg transition-all duration-300 hover:scale-[1.02] bg-white flex flex-col h-full 
        ${isArchived ? 'opacity-75 grayscale' : ''}
        ${isSolicited ? 'ring-4 ring-orange-500 shadow-[0_0_15px_rgba(249,115,22,0.5)] animate-pulse z-10' : 'border border-gray-200'}
    `}>
      
      {/* Header Colorido */}
      <div className={`${statusColor} ${textColor} p-4 relative pr-10 transition-colors duration-500`}>
        {/* Edit Button */}
        <button 
           onClick={() => onEdit(vehicle)}
           className={`absolute top-2 right-2 p-1.5 rounded-full transition-colors backdrop-blur-sm z-10 ${editBtnBg}`}
           title="Editar Viatura"
        >
           <Pencil size={14} />
        </button>

        <div className="flex items-center space-x-3">
          <TypeIcon type={vehicle.type} colorClass={iconColor} />
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-3xl tracking-tighter leading-none">{vehicle.prefix}</span>
              
              {/* Badge da Posição */}
              <div className={`flex flex-col items-center justify-center backdrop-blur-md border rounded-lg px-2 py-0.5 min-w-[3.5rem] shadow-sm ${badgeBg}`} title="Posição no Claviculário">
                  <span className="text-[0.6rem] uppercase font-bold opacity-80 leading-none mb-0.5">Posição</span>
                  <span className="text-xl font-black leading-none">{vehicle.clavicularioNumber}</span>
              </div>
            </div>
            <span className={`text-xs font-bold block mt-1 uppercase ${subTextColor}`}>{StatusLabels[vehicle.status]}</span>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="p-5 flex-grow flex flex-col space-y-3 text-gray-700">
        <h3 className="text-lg font-bold text-gray-900 border-b pb-2">{vehicle.name}</h3>
        
        {/* Origin / Sector Badge */}
        {vehicle.originOrSector && (
            <div className="flex items-center text-xs bg-indigo-50 text-indigo-700 px-2 py-1 rounded border border-indigo-100 font-medium w-fit">
                <Building2 size={12} className="mr-1.5" />
                Origem: {vehicle.originOrSector}
            </div>
        )}
        
        {/* Info Grid */}
        <div className="grid grid-cols-2 gap-2 text-sm">
            <div className="flex flex-col">
                <span className="text-xs text-gray-500 font-bold uppercase">Placa</span>
                <span className="font-mono font-medium">{vehicle.plate}</span>
            </div>
             <div className="flex flex-col">
                <span className="text-xs text-gray-500 font-bold uppercase">Tipo</span>
                <span>{vehicle.type}</span>
            </div>
        </div>

        {/* Dynamic Status Details */}
        {!isAvailable && !isArchived && (
          <div className="bg-gray-50 p-3 rounded-lg border border-gray-100 space-y-2 mt-2">
            
            {/* SOLICITADO (Laranja) */}
            {isSolicited && (
                <div className="flex items-center justify-center p-3 bg-orange-100 text-orange-800 rounded-md font-black text-sm border-2 border-orange-300 mb-2 shadow-inner animate-bounce text-center">
                    <LogOut size={20} className="mr-2" />
                    AGUARDANDO LIBERAÇÃO NO MONITOR
                </div>
            )}

            {/* LAVAGEM */}
            {isWashing && (
                <div className="flex items-center justify-center p-2 bg-blue-100 text-blue-800 rounded-md font-bold text-sm border border-blue-200 mb-2">
                    <ShowerHead size={20} className="mr-2 animate-pulse" />
                    EM LAVAGEM
                </div>
            )}

            {vehicle.keyWith && (
              <div className="flex items-center text-sm">
                <User size={16} className="mr-2 text-gray-500" />
                <span className="font-bold text-gray-900 truncate">{vehicle.keyWith}</span>
              </div>
            )}
            {vehicle.currentMission && (
               <div className="flex items-center text-sm text-amber-700">
               <Info size={16} className="mr-2" />
               <span className="font-medium truncate">{vehicle.currentMission}</span>
             </div>
            )}
            {vehicle.currentDestination && (
               <div className="flex items-center text-sm text-gray-600">
               <MapPin size={16} className="mr-2" />
               <span className="truncate">{vehicle.currentDestination}</span>
             </div>
            )}
             {vehicle.lastExit && !isSolicited && (
               <div className="flex items-center text-xs text-gray-500 font-bold mt-1 bg-gray-100 p-1 rounded">
                 <Clock size={12} className="mr-1" />
                 <span>Saída: {new Date(vehicle.lastExit).toLocaleString('pt-BR', {day: '2-digit', month: '2-digit', hour: '2-digit', minute:'2-digit'})}</span>
               </div>
            )}
          </div>
        )}

        {isArchived && (
            <div className="bg-slate-100 p-3 rounded-lg border border-slate-200 mt-2 text-center">
                <p className="text-sm font-semibold text-slate-600">Viatura Devolvida à Origem</p>
                <p className="text-xs text-slate-400 italic mt-1">{vehicle.observations}</p>
            </div>
        )}

        {/* Observations */}
        {!isArchived && vehicle.observations && (
            <p className="text-xs text-gray-500 italic mt-auto pt-2 line-clamp-2 border-t border-gray-100">
                Obs: {vehicle.observations}
            </p>
        )}
      </div>

      {/* Actions Footer */}
      <div className="p-4 bg-gray-50 border-t space-y-2">
        {!isArchived ? (
            <>
                <div className="grid grid-cols-2 gap-3">
                    <button
                    onClick={() => onTakeKey(vehicle)}
                    disabled={isKeyOut || isSolicited}
                    className={`flex items-center justify-center py-2 px-3 rounded-lg font-black text-sm shadow-sm transition-colors uppercase
                        ${isKeyOut || isSolicited 
                        ? 'bg-gray-200 text-gray-400 cursor-not-allowed' 
                        : 'bg-indigo-600 text-white hover:bg-indigo-700 active:bg-indigo-800'}`}
                    >
                    <Key size={16} className="mr-2" />
                    Pegar
                    </button>

                    <button
                    onClick={() => onReturnKey(vehicle)}
                    disabled={!isKeyOut || isSolicited}
                    className={`flex items-center justify-center py-2 px-3 rounded-lg font-black text-sm shadow-sm transition-colors uppercase
                        ${!isKeyOut || isSolicited
                        ? 'bg-gray-200 text-gray-400 cursor-not-allowed' 
                        : 'bg-green-600 text-white hover:bg-green-700 active:bg-green-800'}`}
                    >
                    Devolver
                    </button>
                </div>

                {!isKeyOut && !isSolicited && (
                    <button 
                        onClick={() => onToggleArchive(vehicle)}
                        className="w-full flex items-center justify-center py-2 px-3 rounded-lg font-bold text-xs shadow-sm transition-colors border border-red-200 text-red-600 hover:bg-red-50 uppercase"
                    >
                        <Archive size={14} className="mr-2" />
                        Arquivar
                    </button>
                )}

                {isSolicited && (
                    <div className="text-xs text-center text-orange-600 font-black animate-pulse uppercase bg-orange-50 py-1 rounded">
                        AGUARDANDO AÇÃO DA CENTRAL...
                    </div>
                )}
            </>
        ) : (
            <button
                onClick={() => onToggleArchive(vehicle)}
                className="w-full flex items-center justify-center py-2 px-3 rounded-lg font-bold text-sm shadow-sm transition-colors bg-green-600 text-white hover:bg-green-700 uppercase"
            >
                <RefreshCw size={16} className="mr-2" />
                Reativar
            </button>
        )}
      </div>
    </div>
  );
};