import React, { useEffect, useState } from 'react';
import { Vehicle, VehicleStatus } from '../types';
import { dbService } from '../services/db';
import { SignaturePad } from './SignaturePad';
import { User, BadgeCheck, Mail, CheckCircle, Loader2, AlertTriangle, Building2, ArrowRight, ShieldCheck, Key, RefreshCw, Archive, Fingerprint, Save, Clock, PenTool } from 'lucide-react';

export const MobileAccess: React.FC = () => {
    // Steps: LOADING -> LANDING -> IDENTITY -> FORM -> SIGNATURE -> SUCCESS
    const [step, setStep] = useState<'LOADING' | 'LANDING' | 'IDENTITY' | 'FORM' | 'SIGNATURE' | 'SUCCESS'>('LOADING');
    const [submitting, setSubmitting] = useState(false);
    const [vehicle, setVehicle] = useState<Vehicle | null>(null);
    const [configError, setConfigError] = useState<string | null>(null);

    // Params
    const params = new URLSearchParams(window.location.search);
    const vehicleId = params.get('vid');
    const action = params.get('action') as 'TAKE' | 'RETURN' | 'ARCHIVE' | 'REACTIVATE';
    const encodedConfig = params.get('cfg'); 

    // Form Data - Identity
    const [authName, setAuthName] = useState('');
    const [authSaram, setAuthSaram] = useState('');
    const [authEmail, setAuthEmail] = useState('');
    
    // Form Data - Mission (Only for TAKE)
    const [mission, setMission] = useState('');
    const [destination, setDestination] = useState('');
    const [observations, setObservations] = useState('');

    useEffect(() => {
        const init = async () => {
            // 0. Carregar dados salvos no celular (LocalStorage)
            const savedName = localStorage.getItem('user_name');
            const savedSaram = localStorage.getItem('user_saram');
            const savedEmail = localStorage.getItem('user_email');
            if (savedName) setAuthName(savedName);
            if (savedSaram) setAuthSaram(savedSaram);
            if (savedEmail) setAuthEmail(savedEmail);

            // 1. Tentar conectar com credenciais da URL
            if (encodedConfig) {
                try {
                    const decoded = JSON.parse(atob(encodedConfig));
                    if (decoded.url && decoded.key) {
                        const connected = dbService.initTemporarySession(decoded.url, decoded.key);
                        if (!connected) {
                            setConfigError("Falha ao conectar ao banco de dados.");
                            return;
                        }
                    }
                } catch (e) {
                    setConfigError("Link inválido.");
                    return;
                }
            } else if (!dbService.hasConfig()) {
                 setConfigError("Configuração não encontrada.");
                 return;
            }

            // 2. Carregar Viatura
            if (!vehicleId) {
                setConfigError("ID da viatura não fornecido.");
                return;
            }

            const v = await dbService.getVehicleById(vehicleId);
            setVehicle(v);
            
            if (v) {
                setStep('LANDING');
            }
        };
        init();
    }, [vehicleId, encodedConfig]);

    // Função intermediária: Confirmar Identidade
    const handleIdentityConfirm = (e: React.FormEvent) => {
        e.preventDefault();
        
        localStorage.setItem('user_name', authName);
        localStorage.setItem('user_saram', authSaram);
        localStorage.setItem('user_email', authEmail);

        if (action === 'TAKE' || action === 'ARCHIVE') {
            setStep('FORM');
        } else {
            // Se for Devolução ou Reativação, não tem form extra, vai para assinatura
            setStep('SIGNATURE'); 
        }
    };

    const handleSubmitForm = async (e: React.FormEvent) => {
        e.preventDefault();
        // Após o form de missão, vai para assinatura
        setStep('SIGNATURE');
    };

    // --- EXECUÇÃO FINAL COM ASSINATURA ---
    const handleSignatureSave = async (signatureData: string) => {
        if (!vehicle) return;
        setSubmitting(true);
        try {
            await executeAction(signatureData);
            setStep('SUCCESS');
        } catch (err) {
            alert('Erro ao processar. Tente novamente.');
            setSubmitting(false);
        }
    };

    const executeAction = async (signature: string) => {
        if (!vehicle) return;
        const nowISO = new Date().toISOString();
        const responsibleFull = `${authName.toUpperCase()} - ${authSaram}`;
        const emailUpper = authEmail.toUpperCase();

        if (action === 'TAKE') {
            const missUpper = mission.toUpperCase();
            const destUpper = destination.toUpperCase();
            
            // EXECUTA DIRETAMENTE PARA MISSÃO (AMARELO)
            await dbService.updateVehicleStatus(
                vehicle.id, vehicle.prefix,
                {
                    status: VehicleStatus.MISSAO, 
                    keyOut: true, // Chave sai
                    keyWith: responsibleFull, 
                    currentMission: missUpper,
                    currentDestination: destUpper,
                    lastExit: nowISO
                },
                {
                    action: 'RETIRADA', // Loga como retirada efetiva
                    responsible: responsibleFull,
                    description: `[MOBILE] [SAÍDA CONFIRMADA] GMAIL: ${emailUpper} | SARAM: ${authSaram} | DESTINO: ${destUpper} | MISSÃO: ${missUpper}`,
                    signatureJson: signature
                }
            );
        } else if (action === 'RETURN') {
            // EXECUTA DIRETAMENTE PARA DISPONÍVEL (VERDE)
            await dbService.updateVehicleStatus(
                vehicle.id, vehicle.prefix,
                {
                    status: VehicleStatus.DISPONIVEL,
                    keyOut: false, // Chave volta
                    keyWith: '',
                    currentMission: '',
                    currentDestination: '',
                    lastEntry: nowISO
                },
                {
                    action: 'DEVOLUCAO', // Loga como devolução efetiva
                    responsible: responsibleFull,
                    description: `[MOBILE] [DEVOLUÇÃO CONFIRMADA] GMAIL: ${emailUpper} | SARAM: ${authSaram}`,
                    signatureJson: signature
                }
            );
        } else if (action === 'ARCHIVE') {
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
                    description: `[MOBILE] [ARQUIVOU] GMAIL: ${emailUpper} | SARAM: ${authSaram} | MOTIVO: ${observations.toUpperCase()}`,
                    signatureJson: signature
                }
            );
        } else if (action === 'REACTIVATE') {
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
                    description: `[MOBILE] [REATIVOU] GMAIL: ${emailUpper} | SARAM: ${authSaram}`,
                    signatureJson: signature
                }
            );
        }
    };

    // --- RENDERIZADORES ---

    if (step === 'LOADING' || configError || !vehicle) {
        if (configError) return <div className="min-h-screen bg-red-50 p-8 flex items-center justify-center text-center text-red-700 font-bold uppercase">{configError}</div>;
        return <div className="min-h-screen bg-slate-100 flex items-center justify-center"><Loader2 size={40} className="text-indigo-600 animate-spin" /></div>;
    }

    if (vehicle.status === VehicleStatus.SOLICITADO && step === 'LANDING') {
         return (
            <div className="min-h-screen bg-orange-50 flex flex-col items-center justify-center p-8 text-center">
                <AlertTriangle size={60} className="text-orange-600 mb-4 animate-pulse" />
                <h1 className="text-2xl font-black text-orange-800 uppercase mb-2">AGUARDANDO LIBERAÇÃO</h1>
                <p className="text-orange-700 font-bold uppercase mb-8">
                    JÁ EXISTE UMA SOLICITAÇÃO PENDENTE PARA ESTA VIATURA NA CENTRAL.
                </p>
                <div className="bg-white p-4 rounded shadow-sm text-xs font-bold text-gray-500">
                    <p>SOLICITANTE: {vehicle.keyWith}</p>
                </div>
            </div>
         )
    }

    const isTake = action === 'TAKE';
    let color = 'bg-indigo-600';
    let actionTitle = 'RETIRAR VIATURA';
    if (action === 'RETURN') { color = 'bg-green-600'; actionTitle = 'DEVOLVER VIATURA'; }
    if (action === 'ARCHIVE') { color = 'bg-slate-700'; actionTitle = 'ARQUIVAR VIATURA'; }

    // 2. LANDING PAGE
    if (step === 'LANDING') {
        return (
            <div className="min-h-screen bg-slate-50 flex flex-col">
                <div className={`${color} h-1/3 min-h-[220px] rounded-b-[3rem] shadow-xl flex flex-col items-center justify-center p-6 text-center relative`}>
                     <div className="bg-white/20 p-4 rounded-full mb-2 backdrop-blur-sm shadow-lg">
                        <Key size={40} className="text-white" />
                    </div>
                    <h1 className="text-2xl font-black text-white uppercase tracking-wide">{actionTitle}</h1>
                </div>

                <div className="flex-1 px-6 -mt-10 pb-8 flex flex-col items-center">
                    <div className="bg-white w-full max-w-sm rounded-2xl shadow-xl p-8 flex flex-col items-center border border-slate-100">
                        <span className="text-xs font-bold text-slate-400 uppercase mb-2">VIATURA SELECIONADA</span>
                        <h2 className="text-5xl font-black text-slate-800 mb-1">{vehicle.prefix}</h2>
                        <h3 className="text-sm font-bold text-slate-500 mb-8 text-center">{vehicle.name}</h3>

                        <button 
                            onClick={() => setStep('IDENTITY')}
                            className={`w-full py-4 rounded-xl text-white font-black text-lg shadow-lg flex items-center justify-center transform active:scale-95 transition-all ${color}`}
                        >
                            CONTINUAR <ArrowRight className="ml-2" />
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // 3. IDENTITY
    if (step === 'IDENTITY') {
        return (
            <div className="min-h-screen bg-gray-50 uppercase flex flex-col">
                <div className="bg-slate-800 text-white p-6 pb-12 rounded-b-[2rem] shadow-lg text-center">
                     <Fingerprint size={48} className="mx-auto mb-2 text-indigo-400" />
                     <h1 className="text-xl font-black">IDENTIFICAÇÃO</h1>
                     <p className="text-xs text-slate-400 mt-1">QUEM ESTÁ REALIZANDO ESTA AÇÃO?</p>
                </div>

                <div className="flex-1 px-4 -mt-8 pb-8">
                    <form onSubmit={handleIdentityConfirm} className="bg-white rounded-2xl shadow-xl p-6 space-y-6">
                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 mb-1">NOME COMPLETO (POSTO/GRAD)</label>
                                <div className="relative">
                                    <User size={18} className="absolute top-3 left-3 text-gray-400" />
                                    <input required type="text" placeholder="EX: 3º SGT SILVA" value={authName} onChange={e => setAuthName(e.target.value.toUpperCase())} className="w-full pl-10 p-3 bg-gray-50 border-gray-200 rounded-lg font-bold text-gray-800 focus:ring-2 focus:ring-indigo-500 outline-none uppercase" />
                                </div>
                            </div>
                            <div className="grid grid-cols-1 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 mb-1">SARAM (7 DÍGITOS)</label>
                                    <input required type="tel" maxLength={7} placeholder="1234567" value={authSaram} onChange={e => setAuthSaram(e.target.value.replace(/\D/g,''))} className="w-full p-3 bg-gray-50 border-gray-200 rounded-lg font-bold text-gray-800 focus:ring-2 focus:ring-indigo-500 outline-none tracking-widest text-center text-xl" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 mb-1">GMAIL</label>
                                    <div className="relative">
                                        <Mail size={18} className="absolute top-3 left-3 text-gray-400" />
                                        <input required type="email" placeholder="email@gmail.com" value={authEmail} onChange={e => setAuthEmail(e.target.value)} className="w-full pl-10 p-3 bg-gray-50 border-gray-200 rounded-lg font-bold text-gray-800 focus:ring-2 focus:ring-indigo-500 outline-none" />
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="pt-4">
                            <button type="submit" className="w-full py-4 rounded-xl text-white font-black text-lg shadow-lg flex items-center justify-center transform active:scale-95 transition-all bg-indigo-600 hover:bg-indigo-700">
                                <BadgeCheck className="mr-2" size={24} /> CONTINUAR
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        );
    }

    // 4. FORM
    if (step === 'FORM') {
        return (
            <div className="min-h-screen bg-gray-50 uppercase flex flex-col">
                <div className={`${color} text-white p-6 pb-12 rounded-b-[2rem] shadow-lg`}>
                    <div className="flex items-center mb-1">
                         <button onClick={() => setStep('IDENTITY')} className="mr-3 p-1 hover:bg-white/20 rounded-full transition-colors">
                             <ArrowRight className="transform rotate-180" size={20}/>
                        </button>
                        <h1 className="text-2xl font-black">DETALHES</h1>
                    </div>
                    <p className="opacity-90 text-sm font-medium ml-9">VIATURA: {vehicle.prefix}</p>
                </div>

                <div className="flex-1 px-4 -mt-8 pb-8">
                    <form onSubmit={handleSubmitForm} className="bg-white rounded-2xl shadow-xl p-6 space-y-5">
                        {action === 'TAKE' && (
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 mb-1">DESTINO DA VIAGEM</label>
                                    <input required type="text" placeholder="EX: CENTRO, OFICINA, QG" value={destination} onChange={e => setDestination(e.target.value.toUpperCase())} className="w-full p-3 bg-gray-50 border-gray-200 rounded-lg font-bold text-gray-800 focus:ring-2 focus:ring-indigo-500 outline-none uppercase" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 mb-1">MISSÃO / MOTIVO</label>
                                    <input required type="text" placeholder="EX: PATRULHA, LEVAR OFÍCIO" value={mission} onChange={e => setMission(e.target.value.toUpperCase())} className="w-full p-3 bg-gray-50 border-gray-200 rounded-lg font-bold text-gray-800 focus:ring-2 focus:ring-indigo-500 outline-none uppercase" />
                                </div>
                            </div>
                        )}
                        {action === 'ARCHIVE' && (
                             <div>
                                 <label className="block text-xs font-bold text-gray-700 mb-1">MOTIVO DO ARQUIVAMENTO</label>
                                 <textarea required rows={3} placeholder="EX: VTR INSERVÍVEL, TRANSFERIDA" value={observations} onChange={e => setObservations(e.target.value.toUpperCase())} className="w-full p-3 bg-gray-50 border-gray-200 rounded-lg font-bold text-gray-800 focus:ring-2 focus:ring-indigo-500 outline-none uppercase" />
                            </div>
                        )}
                        <button className={`w-full py-4 rounded-xl text-white font-black text-lg shadow-lg flex items-center justify-center transform active:scale-95 transition-all ${color}`}>
                             AVANÇAR <ArrowRight className="ml-2" />
                        </button>
                    </form>
                </div>
            </div>
        );
    }

    // 5. SIGNATURE (NEW STEP)
    if (step === 'SIGNATURE') {
        return (
            <div className="min-h-screen bg-gray-50 uppercase flex flex-col">
                <div className={`${color} text-white p-6 pb-12 rounded-b-[2rem] shadow-lg`}>
                    <div className="flex items-center mb-1">
                         <button onClick={() => setStep(action === 'RETURN' || action === 'REACTIVATE' ? 'IDENTITY' : 'FORM')} className="mr-3 p-1 hover:bg-white/20 rounded-full transition-colors">
                             <ArrowRight className="transform rotate-180" size={20}/>
                        </button>
                        <h1 className="text-2xl font-black">ASSINATURA</h1>
                    </div>
                    <p className="opacity-90 text-sm font-medium ml-9">CONFIRME COM SEU DEDO ABAIXO</p>
                </div>

                <div className="flex-1 px-4 -mt-8 pb-8">
                    <div className="bg-white rounded-2xl shadow-xl p-6">
                        <div className="mb-4 text-center">
                            <PenTool size={32} className="mx-auto text-gray-400 mb-2"/>
                            <p className="text-xs font-bold text-gray-500">DESENHE SUA ASSINATURA NA ÁREA ABAIXO</p>
                        </div>
                        
                        {submitting ? (
                            <div className="flex flex-col items-center justify-center py-10">
                                <Loader2 size={48} className={`animate-spin mb-4 text-indigo-600`} />
                                <span className="font-bold text-gray-500">SALVANDO...</span>
                            </div>
                        ) : (
                            <SignaturePad onSave={handleSignatureSave} />
                        )}
                    </div>
                </div>
            </div>
        );
    }

    // 6. SUCCESS
    if (step === 'SUCCESS') {
        const isAction = action === 'TAKE' || action === 'RETURN'; 
        return (
            <div className={`min-h-screen flex flex-col items-center justify-center p-8 text-center ${isTake ? 'bg-yellow-50' : 'bg-green-50'}`}>
                <div className={`w-24 h-24 rounded-full flex items-center justify-center mb-6 shadow-lg animate-bounce ${isTake ? 'bg-yellow-100 text-yellow-600' : 'bg-green-100 text-green-600'}`}>
                    {isTake ? <Clock size={60} /> : <CheckCircle size={60} />}
                </div>
                <h1 className={`text-3xl font-black uppercase mb-2 ${isTake ? 'text-yellow-800' : 'text-green-800'}`}>
                    {isTake ? 'MISSÃO INICIADA!' : 'DEVOLUÇÃO OK!'}
                </h1>
                <p className={`font-bold uppercase mb-8 ${isTake ? 'text-yellow-700' : 'text-green-700'}`}>
                    {isTake ? 'A VIATURA AGORA CONSTA COMO "EM MISSÃO" NA CENTRAL.' : 'A VIATURA AGORA CONSTA COMO "DISPONÍVEL".'}
                </p>
                <div className="bg-white p-6 rounded-xl shadow-md w-full max-w-sm border border-gray-100">
                    <p className="text-xs text-gray-500 font-bold uppercase mb-1">RESPONSÁVEL</p>
                    <p className="text-lg font-black text-gray-800 mb-4">{authName}</p>
                    
                    <div className="border-t border-gray-100 pt-4">
                        <p className="text-xs text-gray-500 font-bold uppercase mb-1">VIATURA</p>
                        <p className="text-xl font-black text-indigo-600">{vehicle.prefix}</p>
                    </div>
                </div>
                <p className="mt-8 text-xs text-gray-400 font-bold uppercase">PODE FECHAR A TELA AGORA</p>
            </div>
        );
    }

    return null;
}