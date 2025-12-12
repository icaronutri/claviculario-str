import React, { useEffect, useState, useMemo, useRef } from 'react';
import { Vehicle, VehicleStatus, StatusLabels, ServiceTeam } from './types';
import { dbService } from './services/db';
import { VehicleCard } from './components/VehicleCard';
import { VehicleForm } from './components/VehicleForm';
import { ActionModal } from './components/ActionModal';
import { MonitorView } from './components/MonitorView';
import { HistoryView } from './components/HistoryView';
import { MobileAccess } from './components/MobileAccess'; // New Component
import { ServiceTeamModal } from './components/ServiceTeamModal';
import { PlusCircle, Filter, Search, LayoutGrid, List, Monitor, Archive, Database, Download, Settings, Save, AlertTriangle, Copy, Terminal, Loader2, ArrowUpRight, Wifi, WifiOff, RefreshCw, Clock, FileText, UserCog, Shield } from 'lucide-react';

const App: React.FC = () => {
  // ROUTING CHECK: 
  // Se tiver 'mobile=true' OU ('vid' E 'action'), renderiza a visão Mobile.
  const params = new URLSearchParams(window.location.search);
  const isMobileMode = params.get('mobile') === 'true' || (params.has('vid') && params.has('action'));

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);
  
  // Service Team State
  const [serviceTeam, setServiceTeam] = useState<ServiceTeam>({ sgt: '', fiscal: '' });
  const [showTeamModal, setShowTeamModal] = useState(false);

  // Modal States
  const [showFormModal, setShowFormModal] = useState(false);
  const [vehicleToEdit, setVehicleToEdit] = useState<Vehicle | undefined>(undefined);
  
  // View States
  const [isMonitorMode, setIsMonitorMode] = useState(false);
  const [isHistoryView, setIsHistoryView] = useState(false);

  // Updated type for Action Modal to include ARCHIVE and REACTIVATE
  const [modalConfig, setModalConfig] = useState<{ vehicle: Vehicle; action: 'TAKE' | 'RETURN' | 'ARCHIVE' | 'REACTIVATE' } | null>(null);
  
  // Estado para guardar a viatura ORIGINAL antes de ficar laranja (para reverter se cancelar)
  const [tempOriginalVehicle, setTempOriginalVehicle] = useState<Vehicle | null>(null);

  // Filters
  const [filterStatus, setFilterStatus] = useState<VehicleStatus | 'ALL' | 'ARCHIVED'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Backup/Config Menu State
  const [showBackupMenu, setShowBackupMenu] = useState(false);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [configTab, setConfigTab] = useState<'CONNECTION' | 'SQL'>('CONNECTION'); // New tab state
  const [isConnected, setIsConnected] = useState(dbService.hasConfig());
  const [connectionStatus, setConnectionStatus] = useState<'CHECKING' | 'ONLINE' | 'OFFLINE'>('CHECKING');
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [isTestingConnection, setIsTestingConnection] = useState(false);

  // Config Form State
  const [configForm, setConfigForm] = useState(dbService.getConfig());

  // Check Connection on Mount
  const checkConnection = async () => {
      setConnectionStatus('CHECKING');
      const result = await dbService.checkConnection();
      if (result.ok) {
          setConnectionStatus('ONLINE');
          setConnectionError(null);
          setIsConnected(true);
          fetchServiceTeam();
      } else {
          setConnectionStatus('OFFLINE');
          setConnectionError(result.message || 'ERRO DESCONHECIDO');
          setIsConnected(false);
      }
  };

  const fetchServiceTeam = async () => {
      const team = await dbService.getServiceTeam();
      setServiceTeam(team);
  };

  useEffect(() => {
      if (!isMobileMode) {
        checkConnection();
      }
  }, [isMobileMode]);

  // Real-time subscription
  useEffect(() => {
    // We subscribe even in Mobile Mode to get updates if needed, but primarily for PC
    const unsubscribe = dbService.subscribeVehicles((data) => {
      // UPDATED SORTING LOGIC:
      // 1. SOLICITADO (Pending Validation) - TOP PRIORITY
      // 2. Key Out (In Mission)
      // 3. Alphabetical by Prefix
      const sorted = data.sort((a, b) => {
        const isASolicited = a.status === VehicleStatus.SOLICITADO;
        const isBSolicited = b.status === VehicleStatus.SOLICITADO;

        if (isASolicited && !isBSolicited) return -1;
        if (!isASolicited && isBSolicited) return 1;

        if (a.keyOut === b.keyOut) return a.prefix.localeCompare(b.prefix);
        return a.keyOut ? -1 : 1;
      });
      setVehicles(sorted);
      setLastSyncTime(new Date()); // Update sync timestamp
    });
    return () => unsubscribe();
  }, []);

  // Filter Logic
  const filteredVehicles = useMemo(() => {
    return vehicles.filter(v => {
      // Basic Search
      const term = searchTerm.toUpperCase(); // FORCE SEARCH UPPERCASE
      const matchesSearch = v.prefix.toUpperCase().includes(term) || 
                            v.name.toUpperCase().includes(term) || 
                            (v.keyWith || '').toUpperCase().includes(term);
      
      if (!matchesSearch) return false;

      // Status Filter Logic
      if (filterStatus === 'ARCHIVED') {
        return v.status === VehicleStatus.BAIXADA;
      }

      if (v.status === VehicleStatus.BAIXADA) {
        return false; // Hide archived by default in ALL and specific status filters
      }

      if (filterStatus === 'ALL') return true;
      
      return v.status === filterStatus;
    });
  }, [vehicles, filterStatus, searchTerm]);

  // --- HANDLERS PARA ABRIR MODAL COM STATUS TEMPORÁRIO (LARANJA) ---

  const handleActionStart = async (vehicle: Vehicle, action: 'TAKE' | 'RETURN' | 'ARCHIVE' | 'REACTIVATE') => {
      // 1. Guarda estado original
      setTempOriginalVehicle({ ...vehicle });

      // 2. Define status visual como SOLICITADO (Laranja) no banco para todos verem que está sendo editado
      // Apenas se não for Reativação (pois já está baixada)
      if (action !== 'REACTIVATE' && vehicle.status !== VehicleStatus.SOLICITADO) {
          try {
              // Atualiza sem gerar log, apenas mudança de status visual
              await dbService.updateVehicleData(vehicle.id, {
                  status: VehicleStatus.SOLICITADO
              });
          } catch (e) {
              console.error("Erro ao definir status temporário", e);
          }
      }

      // 3. Abre Modal
      setModalConfig({ vehicle, action });
  };

  const handleActionClose = async (completed: boolean) => {
      // Se não completou (Cancelou) e temos um backup, reverte
      if (!completed && tempOriginalVehicle && modalConfig) {
          try {
              // Reverte para o estado original
              await dbService.updateVehicleData(modalConfig.vehicle.id, {
                  status: tempOriginalVehicle.status,
                  keyOut: tempOriginalVehicle.keyOut,
                  keyWith: tempOriginalVehicle.keyWith,
                  currentMission: tempOriginalVehicle.currentMission,
                  currentDestination: tempOriginalVehicle.currentDestination
              });
          } catch (e) {
              console.error("Erro ao reverter status", e);
          }
      }
      
      // Limpa estados
      setModalConfig(null);
      setTempOriginalVehicle(null);
  };

  const handleToggleArchive = (vehicle: Vehicle) => {
    if (vehicle.status === VehicleStatus.BAIXADA) {
        handleActionStart(vehicle, 'REACTIVATE');
    } else {
        handleActionStart(vehicle, 'ARCHIVE');
    }
  };

  const handleOpenEdit = (vehicle: Vehicle) => {
    setVehicleToEdit(vehicle);
    setShowFormModal(true);
  };

  const handleOpenCreate = () => {
    if (!isConnected) {
        alert("CONFIGURE O BANCO DE DADOS (SUPABASE) PRIMEIRO.");
        setShowConfigModal(true);
        return;
    }
    setVehicleToEdit(undefined);
    setShowFormModal(true);
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
      e.preventDefault();
      setIsTestingConnection(true);
      
      try {
          await dbService.validateAndSaveConfig(configForm.url, configForm.key);
          // Success
          alert("✅ CONECTADO COM SUCESSO! O SISTEMA IRÁ REINICIAR.");
          window.location.reload();
      } catch (err: any) {
          alert(`❌ ERRO AO CONECTAR: ${err.message}`);
      } finally {
          setIsTestingConnection(false);
      }
  };

  const handleCopySQL = () => {
      const sql = `
-- Tabela de Viaturas
create table if not exists vehicles (
  id uuid primary key,
  prefix text not null,
  claviculario_number text,
  name text,
  type text,
  plate text,
  origin_or_sector text,
  status text,
  key_out boolean default false,
  key_with text,
  last_exit text,
  last_entry text,
  observations text,
  current_mission text,
  current_destination text
);

-- Tabela de Logs
create table if not exists logs (
  id uuid primary key,
  vehicle_id uuid,
  vehicle_prefix text,
  date text,
  action text,
  responsible text,
  description text,
  signature text, -- Mantido por legado
  signature_json jsonb -- NOVA COLUNA PARA ASSINATURA VETORIAL
);

-- GARANTIR QUE AS COLUNAS EXISTAM
alter table logs add column if not exists signature text;
alter table logs add column if not exists signature_json jsonb;

-- Tabela de Configurações (Sgt de Dia, etc)
create table if not exists settings (
  key text primary key,
  value text
);

-- Desabilitar RLS para garantir acesso
alter table vehicles disable row level security;
alter table logs disable row level security;
alter table settings disable row level security;

-- Inserir valores padrão de configuração
insert into settings (key, value) values ('sgt_dia', 'NÃO DEFINIDO') on conflict do nothing;
insert into settings (key, value) values ('fiscal_dia', 'NÃO DEFINIDO') on conflict do nothing;
`;
      navigator.clipboard.writeText(sql);
      alert("SCRIPT SQL COPIADO! COLE NO 'SQL EDITOR' DO SUPABASE E CLIQUE EM RUN.");
  };

  const handleDownloadBackup = async () => {
    try {
        const data = await dbService.getBackupData();
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `backup_supabase_${new Date().toLocaleDateString('pt-BR').replace(/\//g, '-')}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        setShowBackupMenu(false);
    } catch (e) {
        alert("ERRO AO BAIXAR DADOS. VERIFIQUE A CONEXÃO.");
    }
  };

  // Statistics (excluding archived)
  const stats = useMemo(() => {
    const activeVehicles = vehicles.filter(v => v.status !== VehicleStatus.BAIXADA);
    return {
      total: activeVehicles.length,
      available: activeVehicles.filter(v => v.status === VehicleStatus.DISPONIVEL).length,
      mission: activeVehicles.filter(v => v.status === VehicleStatus.MISSAO || v.status === VehicleStatus.CHAVE_FORA).length,
      maintenance: activeVehicles.filter(v => v.status === VehicleStatus.MANUTENCAO).length,
      washing: activeVehicles.filter(v => v.status === VehicleStatus.LAVAGEM).length,
    };
  }, [vehicles]);

  // --- RENDER MOBILE VIEW IF PARAM SET ---
  if (isMobileMode) {
      return <MobileAccess />;
  }

  // --- RENDER MONITOR VIEW ---
  if (isMonitorMode) {
    const activeVehicles = vehicles.filter(v => v.status !== VehicleStatus.BAIXADA);
    return (
      <MonitorView 
        vehicles={activeVehicles} 
        lastSync={lastSyncTime} 
        serviceTeam={serviceTeam} 
        onClose={() => setIsMonitorMode(false)}
      />
    );
  }

  // --- RENDER HISTORY VIEW ---
  if (isHistoryView) {
    return <HistoryView onBack={() => setIsHistoryView(false)} serviceTeam={serviceTeam} />;
  }

  // --- RENDER MAIN DASHBOARD ---
  // Helper to find the latest version of the modal vehicle to pass to the modal
  const activeModalVehicle = modalConfig ? vehicles.find(v => v.id === modalConfig.vehicle.id) : null;

  return (
    <div className="min-h-screen flex flex-col uppercase">
      {/* Navbar */}
      <nav className="bg-slate-900 text-white shadow-lg sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center">
              <LayoutGrid className="h-8 w-8 text-indigo-400 mr-3" />
              <div>
                <h1 className="text-xl font-bold tracking-tight">CLAVICULÁRIO DIGITAL</h1>
                <div className="flex items-center gap-2">
                    <p className="text-xs text-slate-400 font-medium tracking-wide">
                        CONTROLE DE VIATURAS
                    </p>
                    
                    {/* Connection Badge */}
                    {connectionStatus === 'ONLINE' && (
                        <span className="flex items-center px-1.5 py-0.5 bg-green-500/20 border border-green-500/50 rounded text-[10px] font-bold text-green-400">
                            <Wifi size={10} className="mr-1" /> ON
                        </span>
                    )}
                    {connectionStatus === 'OFFLINE' && (
                        <span className="flex items-center px-1.5 py-0.5 bg-red-500/20 border border-red-500/50 rounded text-[10px] font-bold text-red-400 cursor-pointer" onClick={checkConnection} title={connectionError || "ERRO DE CONEXÃO"}>
                            <WifiOff size={10} className="mr-1" /> OFF
                        </span>
                    )}
                     {connectionStatus === 'CHECKING' && (
                        <span className="flex items-center px-1.5 py-0.5 bg-yellow-500/20 border border-yellow-500/50 rounded text-[10px] font-bold text-yellow-400">
                            <Loader2 size={10} className="mr-1 animate-spin" /> ...
                        </span>
                    )}
                </div>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <div className="hidden xl:flex space-x-4 text-sm font-medium">
                <span className="flex items-center"><div className="w-2 h-2 rounded-full bg-green-600 mr-2"></div> LIVRE: {stats.available}</span>
                <span className="flex items-center"><div className="w-2 h-2 rounded-full bg-amber-500 mr-2"></div> MISSÃO: {stats.mission}</span>
                <span className="flex items-center"><div className="w-2 h-2 rounded-full bg-red-600 mr-2"></div> MANUT: {stats.maintenance}</span>
              </div>
              
              <button 
                onClick={() => setShowTeamModal(true)}
                disabled={!isConnected}
                className="bg-slate-800 hover:bg-slate-700 text-amber-400 px-3 py-2 rounded-md text-sm font-medium flex items-center transition-colors border border-slate-700 disabled:opacity-50"
                title="CONFIGURAR EQUIPE DE SERVIÇO (SGT DE DIA)"
              >
                <UserCog size={18} className="mr-2" />
                ESCALA
              </button>

              <button 
                onClick={() => setIsHistoryView(true)}
                className="bg-slate-800 hover:bg-slate-700 text-indigo-300 px-3 py-2 rounded-md text-sm font-medium flex items-center transition-colors border border-slate-700"
                title="VER HISTÓRICO DE MOVIMENTAÇÃO"
              >
                <FileText size={18} className="mr-2" />
                HISTÓRICO
              </button>

              <button 
                onClick={() => setIsMonitorMode(true)}
                className="bg-slate-800 hover:bg-slate-700 text-indigo-300 px-3 py-2 rounded-md text-sm font-medium flex items-center transition-colors border border-slate-700"
                title="ABRIR MODO TV/MONITOR"
              >
                <Monitor size={18} className="mr-2" />
                MONITOR
              </button>

              {/* SETTINGS / DB MENU */}
              <div className="relative">
                <button
                    onClick={() => setShowBackupMenu(!showBackupMenu)}
                    className={`px-3 py-2 rounded-md text-sm font-medium flex items-center transition-colors ${isConnected ? 'bg-slate-700 hover:bg-slate-600' : 'bg-red-900 hover:bg-red-800 animate-pulse'}`}
                    title="BANCO DE DADOS"
                >
                    <Database size={18} className="mr-2" />
                    DADOS
                </button>
                {showBackupMenu && (
                    <div className="absolute right-0 mt-2 w-56 bg-white rounded-md shadow-lg py-1 z-50 border border-gray-200">
                        <button 
                            onClick={() => { setShowConfigModal(true); setShowBackupMenu(false); }}
                            className="flex w-full items-center px-4 py-3 text-sm text-gray-700 hover:bg-gray-100"
                        >
                            <Settings size={16} className="mr-2 text-gray-600" />
                            CONFIGURAR SUPABASE
                        </button>
                        {isConnected && (
                            <button 
                                onClick={handleDownloadBackup}
                                className="flex w-full items-center px-4 py-3 text-sm text-gray-700 hover:bg-gray-100 border-t border-gray-100"
                            >
                                <Download size={16} className="mr-2 text-blue-600" />
                                EXPORTAR JSON
                            </button>
                        )}
                         <button 
                                onClick={() => { checkConnection(); setShowBackupMenu(false); }}
                                className="flex w-full items-center px-4 py-3 text-sm text-gray-700 hover:bg-gray-100 border-t border-gray-100"
                            >
                                <RefreshCw size={16} className="mr-2 text-green-600" />
                                TESTAR CONEXÃO
                        </button>
                    </div>
                )}
              </div>

              <button 
                onClick={handleOpenCreate}
                disabled={!isConnected}
                className={`px-4 py-2 rounded-md text-sm font-medium flex items-center transition-colors ${isConnected ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-500/30' : 'bg-gray-600 text-gray-400 cursor-not-allowed'}`}
              >
                <PlusCircle size={18} className="mr-2" />
                NOVA VTR
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-grow max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        
        {/* Warning if not connected */}
        {connectionStatus === 'OFFLINE' && (
            <div className="mb-6 bg-red-50 border-l-4 border-red-500 p-4 rounded shadow-sm">
                <div className="flex">
                    <div className="flex-shrink-0">
                        <AlertTriangle className="h-5 w-5 text-red-500" />
                    </div>
                    <div className="ml-3">
                        <p className="text-sm text-red-700">
                            <span className="font-bold">ERRO DE CONEXÃO:</span> O SISTEMA NÃO CONSEGUIU CONTACTAR O SUPABASE. 
                            <span className="block mt-1 text-xs">{connectionError}</span>
                        </p>
                        <button onClick={checkConnection} className="mt-2 text-xs font-bold text-red-700 underline">
                            TENTAR NOVAMENTE
                        </button>
                    </div>
                </div>
            </div>
        )}

        {/* Filter Bar */}
        <div className="bg-white p-4 rounded-xl shadow-sm mb-6 flex flex-col md:flex-row gap-4 justify-between items-center border border-gray-200">
          <div className="relative w-full md:w-96">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search size={18} className="text-gray-400" />
            </div>
            <input
              type="text"
              placeholder="BUSCAR PREFIXO, MODELO OU RESPONSÁVEL..."
              className="pl-10 block w-full rounded-lg border-gray-300 bg-gray-50 border p-2.5 text-sm focus:ring-indigo-500 focus:border-indigo-500 uppercase"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value.toUpperCase())}
            />
          </div>

          <div className="flex items-center space-x-2 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
            <Filter size={18} className="text-gray-500 mr-2 flex-shrink-0" />
            <button 
              onClick={() => setFilterStatus('ALL')}
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors whitespace-nowrap ${filterStatus === 'ALL' ? 'bg-slate-800 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              TODAS ({stats.total})
            </button>
            {Object.entries(StatusLabels).filter(([key]) => key !== 'BAIXADA').map(([key, label]) => (
              <button
                key={key}
                onClick={() => setFilterStatus(key as VehicleStatus)}
                className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors whitespace-nowrap ${filterStatus === key ? 'bg-indigo-100 text-indigo-700 border border-indigo-200' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'}`}
              >
                {label}
              </button>
            ))}
            
            <div className="w-px h-6 bg-gray-300 mx-2"></div>
            
            <button
               onClick={() => setFilterStatus('ARCHIVED')}
               className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors whitespace-nowrap flex items-center ${filterStatus === 'ARCHIVED' ? 'bg-slate-600 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
            >
               <Archive size={14} className="mr-2" />
               ARQUIVO
            </button>
          </div>
        </div>

        {/* Grid */}
        {filteredVehicles.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-xl border border-dashed border-gray-300 flex flex-col items-center">
            <div className="h-16 w-16 text-gray-300 mb-4">
              {isConnected ? <Database size={64} /> : <List size={64} />}
            </div>
            <h3 className="mt-2 text-lg font-bold text-gray-900 uppercase">
                {!isConnected 
                    ? 'CONECTE AO SUPABASE PARA VER OS DADOS' 
                    : (filterStatus === 'ARCHIVED' 
                        ? 'NENHUMA VIATURA ARQUIVADA' 
                        : 'SISTEMA PRONTO! NENHUMA VIATURA CADASTRADA.')}
            </h3>
            <p className="mt-1 text-sm text-gray-500 max-w-sm uppercase">
                {isConnected && filterStatus !== 'ARCHIVED' 
                    ? 'O BANCO DE DADOS FOI CONECTADO COM SUCESSO. AGORA VOCÊ PODE COMEÇAR A ADICIONAR SUA FROTA.' 
                    : 'VERIFIQUE A CONEXÃO OU OS FILTROS.'}
            </p>
            
            {isConnected && filterStatus !== 'ARCHIVED' && (
                <button 
                    onClick={handleOpenCreate}
                    className="mt-6 flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700"
                >
                    <PlusCircle className="mr-2" />
                    CADASTRAR PRIMEIRA VIATURA
                </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredVehicles.map(vehicle => (
              <VehicleCard 
                key={vehicle.id} 
                vehicle={vehicle} 
                onTakeKey={(v) => handleActionStart(v, 'TAKE')}
                onReturnKey={(v) => handleActionStart(v, 'RETURN')}
                onToggleArchive={handleToggleArchive}
                onEdit={handleOpenEdit}
              />
            ))}
          </div>
        )}
      </main>

      {/* Modals */}
      {showFormModal && (
        <VehicleForm 
          onClose={() => setShowFormModal(false)} 
          vehicleToEdit={vehicleToEdit}
        />
      )}
      
      {modalConfig && activeModalVehicle && (
        <ActionModal 
          vehicle={activeModalVehicle} 
          action={modalConfig.action} 
          onClose={(success) => handleActionClose(success || false)}
          occupiedPositions={new Set(vehicles.filter(v => v.status !== VehicleStatus.BAIXADA && v.id !== modalConfig.vehicle.id).map(v => v.clavicularioNumber))}
        />
      )}

      {showTeamModal && (
          <ServiceTeamModal 
            currentTeam={serviceTeam}
            onClose={() => setShowTeamModal(false)}
            onUpdate={fetchServiceTeam}
          />
      )}

      {/* CONFIG MODAL */}
      {showConfigModal && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
              <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
                  <div className="bg-slate-900 text-white p-4 flex justify-between items-center">
                      <h2 className="text-lg font-bold flex items-center uppercase">
                          <Settings className="mr-2" /> CONFIGURAÇÃO DO BANCO DE DADOS
                      </h2>
                      <div className="flex space-x-2 text-xs font-semibold">
                          <button 
                             onClick={() => setConfigTab('CONNECTION')}
                             className={`px-3 py-1 rounded ${configTab === 'CONNECTION' ? 'bg-indigo-500 text-white' : 'bg-slate-700 text-slate-300'}`}
                          >
                              1. CONEXÃO
                          </button>
                          <button 
                             onClick={() => setConfigTab('SQL')}
                             className={`px-3 py-1 rounded ${configTab === 'SQL' ? 'bg-indigo-500 text-white' : 'bg-slate-700 text-slate-300'}`}
                          >
                              2. TABELAS (SQL)
                          </button>
                      </div>
                  </div>

                  <div className="p-6 overflow-y-auto">
                      {configTab === 'CONNECTION' ? (
                        <form onSubmit={handleSaveConfig} className="space-y-4">
                            <div className="bg-blue-50 p-4 rounded text-sm text-blue-800 mb-4">
                                <p className="font-bold mb-1 uppercase">PASSO 1: CONECTAR</p>
                                <ol className="list-decimal pl-4 space-y-1 uppercase">
                                    <li>NO PAINEL DO SUPABASE, VÁ EM <strong>PROJECT SETTINGS (ÍCONE ENGRENAGEM) &gt; API</strong>.</li>
                                    <li>COPIE O <strong>PROJECT URL</strong> E COLE ABAIXO.</li>
                                    <li>COPIE A <strong>ANON PUBLIC KEY</strong> E COLE ABAIXO.</li>
                                </ol>
                            </div>
                            
                            <div>
                                <label className="block text-sm font-medium text-gray-700">PROJECT URL (SUPABASE)</label>
                                <input 
                                    type="text" 
                                    required
                                    placeholder="HTTPS://XYZ.SUPABASE.CO"
                                    className="mt-1 block w-full rounded-md border border-gray-300 p-2 text-sm"
                                    value={configForm.url}
                                    onChange={(e) => setConfigForm({...configForm, url: e.target.value})}
                                />
                            </div>
                            
                            <div>
                                <label className="block text-sm font-medium text-gray-700">API KEY (ANON/PUBLIC)</label>
                                <input 
                                    type="password" 
                                    required
                                    placeholder="eyJh..."
                                    className="mt-1 block w-full rounded-md border border-gray-300 p-2 text-sm"
                                    value={configForm.key}
                                    onChange={(e) => setConfigForm({...configForm, key: e.target.value})}
                                />
                            </div>

                            <div className="pt-4 flex justify-end space-x-3">
                                <button 
                                    type="button" 
                                    onClick={() => setShowConfigModal(false)}
                                    className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-md uppercase"
                                >
                                    CANCELAR
                                </button>
                                <button 
                                    type="submit" 
                                    disabled={isTestingConnection}
                                    className="px-4 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-700 rounded-md flex items-center disabled:opacity-50 uppercase"
                                >
                                    {isTestingConnection ? (
                                        <>
                                            <Loader2 size={16} className="mr-2 animate-spin" /> TESTANDO...
                                        </>
                                    ) : (
                                        <>
                                            <Save size={16} className="mr-2" /> SALVAR E CONECTAR
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                      ) : (
                          <div className="space-y-4">
                              <div className="bg-amber-50 p-4 rounded text-sm text-amber-800 mb-4 border border-amber-200">
                                  <p className="font-bold mb-1 flex items-center uppercase"><AlertTriangle size={14} className="mr-1"/> PASSO 2: CRIAR TABELAS</p>
                                  <p className="uppercase">O SUPABASE PRECISA SABER QUAIS DADOS VAMOS SALVAR. COPIE O CÓDIGO ABAIXO E EXECUTE NO PAINEL.</p>
                                  <ol className="list-decimal pl-4 space-y-1 mt-2 uppercase">
                                      <li>NO MENU ESQUERDO DO SUPABASE, CLIQUE EM <strong>SQL EDITOR</strong>.</li>
                                      <li>CLIQUE EM <strong>NEW QUERY</strong>.</li>
                                      <li>COLE O CÓDIGO ABAIXO E CLIQUE EM <strong>RUN</strong> (BOTÃO VERDE NO CANTO INFERIOR DIREITO).</li>
                                  </ol>
                              </div>

                              <div className="relative">
                                  <pre className="bg-slate-900 text-slate-300 p-4 rounded-lg text-xs font-mono overflow-x-auto border border-slate-700">
{`-- Tabela de Viaturas
create table if not exists vehicles (
  id uuid primary key,
  prefix text not null,
  claviculario_number text,
  name text,
  type text,
  plate text,
  origin_or_sector text,
  status text,
  key_out boolean default false,
  key_with text,
  last_exit text,
  last_entry text,
  observations text,
  current_mission text,
  current_destination text
);

-- Tabela de Logs
create table if not exists logs (
  id uuid primary key,
  vehicle_id uuid,
  vehicle_prefix text,
  date text,
  action text,
  responsible text,
  description text,
  signature text, -- Mantido por legado
  signature_json jsonb -- NOVA COLUNA PARA ASSINATURA VETORIAL
);

-- GARANTIR QUE AS COLUNAS EXISTAM
alter table logs add column if not exists signature text;
alter table logs add column if not exists signature_json jsonb;

-- Tabela de Configurações (Sgt de Dia, etc)
create table if not exists settings (
  key text primary key,
  value text
);

-- Desabilitar RLS para garantir acesso com a Key Padrão (Anon)
-- Isso evita erros de permissão em novos projetos
alter table vehicles disable row level security;
alter table logs disable row level security;
alter table settings disable row level security;

-- Inserir valores padrão de configuração
insert into settings (key, value) values ('sgt_dia', 'NÃO DEFINIDO') on conflict do nothing;
insert into settings (key, value) values ('fiscal_dia', 'NÃO DEFINIDO') on conflict do nothing;
`}
                                  </pre>
                                  <button 
                                    onClick={handleCopySQL}
                                    className="absolute top-2 right-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs px-2 py-1 rounded flex items-center shadow uppercase"
                                  >
                                      <Copy size={12} className="mr-1" /> COPIAR CÓDIGO
                                  </button>
                              </div>
                              
                              <div className="pt-2 flex justify-end">
                                  <button 
                                      type="button" 
                                      onClick={() => setShowConfigModal(false)}
                                      className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-md uppercase"
                                  >
                                      FECHAR
                                  </button>
                              </div>
                          </div>
                      )}
                  </div>
              </div>
          </div>
      )}
    </div>
  );
};

export default App;