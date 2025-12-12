import React, { useState, useEffect, useRef } from 'react';
import { dbService } from '../services/db';
import { Log, ServiceTeam } from '../types';
import { Calendar, Search, Filter, Printer, Loader2, ArrowLeft, FileText, Download, RefreshCw, FileSpreadsheet, Key, CheckCircle, AlertTriangle, PlusCircle, Archive, RotateCcw, PenTool } from 'lucide-react';

interface HistoryViewProps {
  onBack: () => void;
  serviceTeam?: ServiceTeam;
}

const SignatureRenderer = ({ data }: { data: string }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const canvas = canvasRef.current;
        if(!canvas) return;
        const ctx = canvas.getContext('2d');
        if(!ctx) return;
        
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';

        try {
            const paths = JSON.parse(data);
            ctx.beginPath();
            paths.forEach((path: any) => {
                if(path.length > 0) {
                    ctx.moveTo(path[0].x, path[0].y);
                    path.forEach((p: any) => ctx.lineTo(p.x, p.y));
                }
            });
            ctx.stroke();
        } catch(e) {}
    }, [data]);
    return <canvas ref={canvasRef} width={300} height={150} className="h-10 w-auto mx-auto border border-transparent" />
}

export const HistoryView: React.FC<HistoryViewProps> = ({ onBack, serviceTeam }) => {
  // Dates
  const todayStr = new Date().toISOString().split('T')[0];
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7); // Default to last 7 days for quick load
    return d.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(todayStr);
  
  const [logs, setLogs] = useState<Log[]>([]);
  const [loading, setLoading] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  
  // Client-side filtering
  const [searchTerm, setSearchTerm] = useState('');
  const [filterAction, setFilterAction] = useState<string>('ALL');

  // Print Mode State
  const [isPrintMode, setIsPrintMode] = useState(false);
  
  // Editable Signature States
  const [printSgtName, setPrintSgtName] = useState('');

  // Initial load of signature names
  useEffect(() => {
      if (serviceTeam) {
          setPrintSgtName(serviceTeam.sgt);
      }
  }, [serviceTeam]);

  const fetchLogs = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
        const data = await dbService.getFilteredLogs(startDate, endDate);
        setLogs(data);
    } catch (e) {
        if (!silent) alert("Erro ao buscar histórico. Verifique se o banco 'logs' foi criado corretamente.");
    } finally {
        if (!silent) setLoading(false);
    }
  };

  // Initial Fetch & Date Change
  useEffect(() => {
      fetchLogs();
  }, [startDate, endDate]);

  // Auto Refresh Interval
  useEffect(() => {
      let interval: any;
      if (autoRefresh) {
          interval = setInterval(() => {
              fetchLogs(true);
          }, 3000); // 3 seconds
      }
      return () => clearInterval(interval);
  }, [autoRefresh, startDate, endDate]);

  const filteredLogs = logs.filter(log => {
      const term = searchTerm.toUpperCase();
      const prefix = (log.vehiclePrefix || '').toUpperCase();
      const responsible = (log.responsible || '').toUpperCase();
      const description = (log.description || '').toUpperCase();

      const matchesSearch = 
        prefix.includes(term) || 
        responsible.includes(term) || 
        description.includes(term);
      
      const matchesAction = filterAction === 'ALL' || (log.action || '').toUpperCase() === filterAction.toUpperCase();

      return matchesSearch && matchesAction;
  });

  const handlePrint = () => {
      setIsPrintMode(true);
      setTimeout(() => {
          window.print();
      }, 500);
  };

  const handleExportCSV = () => {
      const headers = ['DATA/HORA', 'VIATURA', 'AÇÃO', 'RESPONSÁVEL', 'DESCRIÇÃO'];
      const csvContent = [
          headers.join(','),
          ...filteredLogs.map(log => {
              const date = new Date(log.date).toLocaleString('pt-BR');
              // Escape quotes and commas
              const desc = `"${(log.description || '').replace(/"/g, '""')}"`;
              return [date, log.vehiclePrefix, log.action, log.responsible, desc].join(',');
          })
      ].join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `relatorio_viaturas_${startDate}_${endDate}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
  };

  const setDateRange = (days: number) => {
      const end = new Date();
      const start = new Date();
      if (days === 0) {
          // Today
      } else if (days === 1) {
          // Yesterday
          start.setDate(start.getDate() - 1);
          end.setDate(end.getDate() - 1);
      } else {
          start.setDate(start.getDate() - days);
      }
      setEndDate(end.toISOString().split('T')[0]);
      setStartDate(start.toISOString().split('T')[0]);
  };

  // Helpers for Icons
  const getActionIcon = (action: string) => {
      if (action.includes('RETIRADA')) return <Key size={14} className="mr-1" />;
      if (action.includes('DEVOLUCAO')) return <CheckCircle size={14} className="mr-1" />;
      if (action.includes('MANUTENCAO')) return <AlertTriangle size={14} className="mr-1" />;
      if (action.includes('CADASTRO')) return <PlusCircle size={14} className="mr-1" />;
      if (action.includes('ARQUIVAMENTO')) return <Archive size={14} className="mr-1" />;
      if (action.includes('REATIVACAO')) return <RotateCcw size={14} className="mr-1" />;
      return <FileText size={14} className="mr-1" />;
  };

  // Unique actions for filter dropdown
  const actionTypes = Array.from(new Set(logs.map(l => l.action).filter(Boolean)));

  if (isPrintMode) {
      return (
          <div className="min-h-screen bg-white text-black p-8 font-serif">
              {/* --- CABEÇALHO OFICIAL (PARTE DIÁRIA) --- */}
              <div className="mb-6 border-b-2 border-black pb-4 text-center">
                  <h2 className="text-sm font-bold uppercase tracking-widest text-gray-600">CLAVICULÁRIO DIGITAL DA GARAGEM</h2>
                  <h1 className="text-2xl font-black uppercase mt-1">PARTE DIÁRIA DE VIATURAS</h1>
                  <p className="text-xs font-bold uppercase mt-1">CONTROLE DE CLAVICULÁRIO / ENTRADA E SAÍDA</p>
                  
                  <div className="flex justify-between items-end mt-6 border border-black p-3">
                      <div className="text-left">
                          <p className="text-xs font-bold">PERÍODO:</p>
                          <p className="text-sm">DE: {new Date(startDate).toLocaleDateString('pt-BR')} ATÉ: {new Date(endDate).toLocaleDateString('pt-BR')}</p>
                      </div>
                      <div className="text-right">
                          <p className="text-xs font-bold">EMISSÃO:</p>
                          <p className="text-sm">{new Date().toLocaleString('pt-BR')}</p>
                      </div>
                  </div>
              </div>

              {/* --- TABELA OFICIAL --- */}
              <table className="w-full text-[10px] text-left border-collapse border border-black table-fixed">
                  <thead>
                      <tr className="bg-gray-200">
                          <th className="py-2 pl-2 border border-black font-bold uppercase w-16">HORA</th>
                          <th className="py-2 pl-2 border border-black font-bold uppercase w-20">VIATURA</th>
                          <th className="py-2 pl-2 border border-black font-bold uppercase w-20">AÇÃO</th>
                          <th className="py-2 pl-2 border border-black font-bold uppercase w-32">RESPONSÁVEL</th>
                          <th className="py-2 pl-2 border border-black font-bold uppercase">DESCRIÇÃO / HISTÓRICO</th>
                          <th className="py-2 pl-2 border border-black font-bold uppercase w-28 text-center">ASSINATURA</th>
                      </tr>
                  </thead>
                  <tbody>
                      {filteredLogs.map((log) => (
                          <tr key={log.id} className="border border-black">
                              <td className="py-1 pl-2 border border-black whitespace-nowrap font-mono">
                                  {new Date(log.date).toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit'})}
                                  <span className="block text-[8px] text-gray-500">{new Date(log.date).toLocaleDateString('pt-BR')}</span>
                              </td>
                              <td className="py-1 pl-2 border border-black font-bold">{log.vehiclePrefix}</td>
                              <td className="py-1 pl-2 border border-black">{log.action}</td>
                              <td className="py-1 pl-2 border border-black">{log.responsible}</td>
                              <td className="py-1 pl-2 border border-black break-words">{log.description}</td>
                              <td className="py-1 border border-black text-center align-middle h-12">
                                  {log.signatureJson ? (
                                      <SignatureRenderer data={log.signatureJson} />
                                  ) : log.signature ? (
                                      <img src={log.signature} alt="Assinatura" className="h-10 max-w-[100px] mx-auto object-contain block" />
                                  ) : (
                                      <span className="text-[8px] text-gray-400 italic">NÃO ASSINADO</span>
                                  )}
                              </td>
                          </tr>
                      ))}
                      {filteredLogs.length === 0 && (
                          <tr>
                              <td colSpan={6} className="py-4 text-center italic border border-black">Nenhuma movimentação registrada neste período.</td>
                          </tr>
                      )}
                  </tbody>
              </table>

              {/* --- RODAPÉ COM ASSINATURAS (EDITÁVEIS) --- */}
              <div className="mt-16 flex justify-center px-10 print:mt-24">
                  <div className="w-1/2 text-center group">
                      <div className="border-t border-black pt-2">
                          {/* INPUT DISFARÇADO PARA IMPRESSÃO - Puxa do State que veio da Escala */}
                          <input 
                            type="text" 
                            className="w-full text-center font-bold text-sm uppercase bg-transparent border-none focus:ring-0 p-0 placeholder-gray-300 print:placeholder-transparent"
                            placeholder="DEFINA NA ESCALA OU DIGITE AQUI"
                            value={printSgtName}
                            onChange={(e) => setPrintSgtName(e.target.value.toUpperCase())}
                          />
                          <p className="font-bold text-xs mt-1">SARGENTO DE DIA</p>
                      </div>
                  </div>
              </div>

              {/* Botão flutuante para sair do modo impressão (não sai na impressão) */}
              <div className="fixed bottom-4 right-4 print:hidden flex gap-2">
                  <div className="bg-yellow-100 text-yellow-800 px-4 py-3 rounded-lg text-xs font-bold shadow-lg flex items-center border border-yellow-200">
                      <AlertTriangle size={16} className="mr-2" />
                      DICA: O NOME VEM DA ESCALA, MAS VOCÊ PODE EDITAR CLICANDO NELE.
                  </div>
                  <button 
                    onClick={() => setIsPrintMode(false)}
                    className="bg-red-600 text-white px-6 py-3 rounded-full font-bold shadow-lg hover:bg-red-700 flex items-center"
                  >
                      <ArrowLeft className="mr-2" /> VOLTAR
                  </button>
              </div>
          </div>
      );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col uppercase">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
              <div className="flex items-center">
                  <button 
                    onClick={onBack}
                    className="mr-4 p-2 rounded-full hover:bg-slate-100 text-slate-500 transition-colors"
                  >
                      <ArrowLeft size={24} />
                  </button>
                  <div>
                      <h1 className="text-xl font-bold text-slate-800 flex items-center">
                          <FileText className="mr-2 text-indigo-600" />
                          HISTÓRICO DE MOVIMENTAÇÕES
                      </h1>
                      <div className="flex items-center gap-2">
                        <p className="text-xs text-slate-400">CONSULTA E RELATÓRIOS</p>
                        {loading && <span className="text-xs text-indigo-500 flex items-center"><Loader2 size={10} className="animate-spin mr-1"/> ATUALIZANDO</span>}
                      </div>
                  </div>
              </div>

              <div className="flex space-x-2">
                   <button 
                    onClick={() => setAutoRefresh(!autoRefresh)}
                    className={`flex items-center px-3 py-2 rounded-lg font-bold text-xs shadow-sm transition-colors border ${autoRefresh ? 'bg-indigo-50 border-indigo-200 text-indigo-700' : 'bg-white border-slate-300 text-slate-500'}`}
                    title="Atualização Automática (3s)"
                  >
                      <RefreshCw size={14} className={`mr-2 ${autoRefresh ? 'animate-spin' : ''}`} />
                      {autoRefresh ? 'AUTO ON' : 'AUTO OFF'}
                  </button>

                  <button 
                    onClick={handleExportCSV}
                    disabled={filteredLogs.length === 0}
                    className="flex items-center px-3 py-2 rounded-lg font-bold text-xs shadow-sm transition-colors bg-green-50 border border-green-200 text-green-700 hover:bg-green-100 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                      <FileSpreadsheet size={16} className="mr-2" />
                      EXCEL / CSV
                  </button>

                  <button 
                    onClick={handlePrint}
                    disabled={filteredLogs.length === 0}
                    className={`flex items-center px-4 py-2 rounded-lg font-bold text-sm shadow-sm transition-colors ${filteredLogs.length === 0 ? 'bg-gray-200 text-gray-400' : 'bg-indigo-600 text-white hover:bg-indigo-700'}`}
                  >
                      <Printer size={18} className="mr-2" />
                      IMPRIMIR / PDF
                  </button>
              </div>
          </div>

          {/* Filters Toolbar */}
          <div className="bg-slate-50 border-t border-slate-200 px-4 py-3">
              <div className="max-w-7xl mx-auto flex flex-col xl:flex-row gap-4 items-end xl:items-center">
                  
                  {/* Date Range Shortcuts */}
                  <div className="flex space-x-1 overflow-x-auto pb-1 xl:pb-0">
                      <button onClick={() => setDateRange(0)} className={`px-3 py-1 text-xs font-bold rounded-full ${endDate === todayStr && startDate === todayStr ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-300 text-gray-600 hover:bg-gray-50'}`}>HOJE</button>
                      <button onClick={() => setDateRange(1)} className="px-3 py-1 text-xs font-bold rounded-full bg-white border border-gray-300 text-gray-600 hover:bg-gray-50 whitespace-nowrap">ONTEM</button>
                      <button onClick={() => setDateRange(7)} className="px-3 py-1 text-xs font-bold rounded-full bg-white border border-gray-300 text-gray-600 hover:bg-gray-50 whitespace-nowrap">7 DIAS</button>
                      <button onClick={() => setDateRange(30)} className="px-3 py-1 text-xs font-bold rounded-full bg-white border border-gray-300 text-gray-600 hover:bg-gray-50 whitespace-nowrap">30 DIAS</button>
                  </div>

                  <div className="w-px h-8 bg-gray-300 hidden xl:block"></div>

                  {/* Date Inputs */}
                  <div className="flex items-center space-x-2 bg-white p-1 rounded-md border border-slate-300">
                      <div className="flex items-center px-2">
                          <Calendar size={16} className="text-slate-400 mr-2" />
                          <span className="text-xs font-bold text-slate-500 mr-2">DE:</span>
                          <input 
                            type="date" 
                            className="text-sm font-medium focus:outline-none uppercase text-slate-700"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                          />
                      </div>
                      <div className="w-px h-6 bg-slate-200"></div>
                      <div className="flex items-center px-2">
                          <span className="text-xs font-bold text-slate-500 mr-2">ATÉ:</span>
                          <input 
                            type="date" 
                            className="text-sm font-medium focus:outline-none uppercase text-slate-700"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                          />
                      </div>
                  </div>

                  {/* Search */}
                  <div className="relative flex-grow w-full xl:w-auto">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                          <Search size={16} className="text-slate-400" />
                      </div>
                      <input
                          type="text"
                          placeholder="FILTRAR POR PREFIXO, NOME OU DETALHE..."
                          className="pl-9 block w-full rounded-md border border-slate-300 p-2 text-sm focus:ring-indigo-500 focus:border-indigo-500 uppercase"
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value.toUpperCase())}
                      />
                  </div>

                  {/* Action Filter */}
                  <div className="relative min-w-[180px] w-full xl:w-auto">
                       <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                          <Filter size={16} className="text-slate-400" />
                      </div>
                      <select
                          className="pl-9 block w-full rounded-md border border-slate-300 p-2 text-sm focus:ring-indigo-500 focus:border-indigo-500 uppercase appearance-none bg-white"
                          value={filterAction}
                          onChange={(e) => setFilterAction(e.target.value)}
                      >
                          <option value="ALL">TODAS AS AÇÕES</option>
                          {actionTypes.map(action => (
                              <option key={action} value={action}>{action}</option>
                          ))}
                      </select>
                  </div>
              </div>
          </div>
      </div>

      {/* Main Content List */}
      <div className="flex-grow max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6">
          {loading && logs.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                  <Loader2 size={40} className="animate-spin mb-4" />
                  <p className="font-medium">CARREGANDO DADOS...</p>
              </div>
          ) : filteredLogs.length === 0 ? (
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-12 text-center">
                  <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-slate-100 mb-4">
                      <Search size={32} className="text-slate-400" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-800">NENHUM REGISTRO ENCONTRADO</h3>
                  <p className="text-slate-500 text-sm mt-1">
                     VERIFIQUE O FILTRO DE DATAS OU SE HÁ LANÇAMENTOS NO PERÍODO.
                  </p>
              </div>
          ) : (
              <div className="bg-white shadow-sm rounded-lg border border-slate-200 overflow-hidden">
                  <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-slate-200">
                          <thead className="bg-slate-50">
                              <tr>
                                  <th scope="col" className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">DATA / HORA</th>
                                  <th scope="col" className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">VIATURA</th>
                                  <th scope="col" className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">AÇÃO</th>
                                  <th scope="col" className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">RESPONSÁVEL</th>
                                  <th scope="col" className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">DETALHES</th>
                                  <th scope="col" className="px-6 py-3 text-center text-xs font-bold text-slate-500 uppercase tracking-wider">ASSINATURA</th>
                              </tr>
                          </thead>
                          <tbody className="bg-white divide-y divide-slate-200">
                              {filteredLogs.map((log) => {
                                  let badgeColor = 'bg-slate-100 text-slate-800 border-slate-200';
                                  if (log.action && log.action.includes('RETIRADA')) badgeColor = 'bg-amber-50 text-amber-800 border-amber-200';
                                  if (log.action && log.action.includes('DEVOLUCAO')) badgeColor = 'bg-green-50 text-green-800 border-green-200';
                                  if (log.action && log.action.includes('CADASTRO')) badgeColor = 'bg-blue-50 text-blue-800 border-blue-200';
                                  if (log.action && log.action.includes('ARQUIVAMENTO')) badgeColor = 'bg-red-50 text-red-800 border-red-200';
                                  if (log.action && log.action.includes('REATIVACAO')) badgeColor = 'bg-indigo-50 text-indigo-800 border-indigo-200';

                                  return (
                                      <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                                          <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600 font-mono">
                                              {new Date(log.date).toLocaleString('pt-BR')}
                                          </td>
                                          <td className="px-6 py-4 whitespace-nowrap">
                                              <span className="text-sm font-black text-slate-900">{log.vehiclePrefix}</span>
                                          </td>
                                          <td className="px-6 py-4 whitespace-nowrap">
                                              <span className={`px-2 py-1 inline-flex items-center text-xs leading-5 font-bold rounded border ${badgeColor}`}>
                                                  {getActionIcon(log.action || '')}
                                                  {log.action}
                                              </span>
                                          </td>
                                          <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-slate-700">
                                              {log.responsible}
                                          </td>
                                          <td className="px-6 py-4 text-sm text-slate-500 max-w-md truncate" title={log.description}>
                                              {log.description}
                                          </td>
                                          <td className="px-6 py-4 whitespace-nowrap text-center">
                                                {log.signatureJson ? (
                                                    <div className="relative group cursor-help">
                                                        <SignatureRenderer data={log.signatureJson} />
                                                        <div className="text-[10px] text-center mt-1 font-bold text-gray-500">DIGITAL (VETOR)</div>
                                                    </div>
                                                ) : log.signature ? (
                                                    <div className="relative group cursor-help">
                                                        <PenTool size={16} className="text-indigo-500 mx-auto" />
                                                        <div className="absolute hidden group-hover:block bottom-full right-0 bg-white shadow-xl border border-gray-200 p-2 rounded z-50 min-w-[150px]">
                                                            <img src={log.signature} alt="Assinatura" className="w-full h-auto bg-white" />
                                                            <div className="text-[10px] text-center mt-1 font-bold text-gray-500">IMAGEM LEGADA</div>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-gray-300">-</span>
                                                )}
                                          </td>
                                      </tr>
                                  );
                              })}
                          </tbody>
                      </table>
                  </div>
                  <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-500 font-bold flex justify-between items-center">
                      <span>MOSTRANDO {filteredLogs.length} REGISTROS</span>
                      {filteredLogs.length > 500 && <span className="text-amber-600 flex items-center"><AlertTriangle size={12} className="mr-1"/> MUITOS DADOS, USE OS FILTROS</span>}
                  </div>
              </div>
          )}
      </div>
    </div>
  );
};