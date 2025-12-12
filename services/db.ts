import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Vehicle, Log, VehicleStatus, ServiceTeam } from '../types';

// Storage keys for configuration
const STORAGE_KEY_SUPABASE_URL = 'claviculario_supabase_url';
const STORAGE_KEY_SUPABASE_KEY = 'claviculario_supabase_key';

// Default credentials provided by user
const DEFAULT_URL = "https://zkcwdnqedvarrfvvklhl.supabase.co";
const DEFAULT_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InprY3dkbnFlZHZhcnJmdnZrbGhsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU0MTEzMzYsImV4cCI6MjA4MDk4NzMzNn0.LJnOhaOhjRjNJQ5ejM6lgA36O80EVa31vW3HGg_vVLA";

let supabase: SupabaseClient | null = null;
// Array to hold active listeners for manual updates
let vehicleListeners: ((vehicles: Vehicle[]) => void)[] = [];

// Helper to initialize client dynamically
const initSupabase = () => {
  let url = localStorage.getItem(STORAGE_KEY_SUPABASE_URL);
  let key = localStorage.getItem(STORAGE_KEY_SUPABASE_KEY);
  
  // Use defaults if not configured locally
  if (!url || !url.trim()) url = DEFAULT_URL;
  if (!key || !key.trim()) key = DEFAULT_KEY;
  
  if (url && key) {
    try {
      supabase = createClient(url, key);
      console.log("Supabase initialized with URL:", url);
    } catch (e) {
      console.error("Failed to init Supabase", e);
      supabase = null;
    }
  } else {
    supabase = null;
  }
  return supabase;
};

// Initialize on load
initSupabase();

// --- MAPPING HELPERS (App uses camelCase, DB uses snake_case) ---

const mapVehicleFromDB = (dbVehicle: any): Vehicle => ({
  id: dbVehicle.id,
  prefix: dbVehicle.prefix || '',
  clavicularioNumber: dbVehicle.claviculario_number || '',
  name: dbVehicle.name || '',
  type: dbVehicle.type,
  plate: dbVehicle.plate || '',
  originOrSector: dbVehicle.origin_or_sector,
  status: dbVehicle.status as VehicleStatus,
  keyOut: !!dbVehicle.key_out,
  keyWith: dbVehicle.key_with || '',
  lastExit: dbVehicle.last_exit,
  lastEntry: dbVehicle.last_entry,
  observations: dbVehicle.observations || '',
  currentMission: dbVehicle.current_mission,
  currentDestination: dbVehicle.current_destination
});

const mapVehicleToDB = (vehicle: Partial<Vehicle>) => {
  const dbObj: any = {};
  if (vehicle.id) dbObj.id = vehicle.id;
  if (vehicle.prefix) dbObj.prefix = vehicle.prefix;
  if (vehicle.clavicularioNumber !== undefined) dbObj.claviculario_number = vehicle.clavicularioNumber;
  if (vehicle.name) dbObj.name = vehicle.name;
  if (vehicle.type) dbObj.type = vehicle.type;
  if (vehicle.plate) dbObj.plate = vehicle.plate;
  if (vehicle.originOrSector !== undefined) dbObj.origin_or_sector = vehicle.originOrSector;
  if (vehicle.status) dbObj.status = vehicle.status;
  if (vehicle.keyOut !== undefined) dbObj.key_out = vehicle.keyOut;
  if (vehicle.keyWith !== undefined) dbObj.key_with = vehicle.keyWith;
  if (vehicle.lastExit !== undefined) dbObj.last_exit = vehicle.lastExit;
  if (vehicle.lastEntry !== undefined) dbObj.last_entry = vehicle.lastEntry;
  if (vehicle.observations !== undefined) dbObj.observations = vehicle.observations;
  if (vehicle.currentMission !== undefined) dbObj.current_mission = vehicle.currentMission;
  if (vehicle.currentDestination !== undefined) dbObj.current_destination = vehicle.currentDestination;
  return dbObj;
};

const mapLogToDB = (log: Log) => ({
  id: log.id,
  vehicle_id: log.vehicleId,
  vehicle_prefix: log.vehiclePrefix,
  date: log.date,
  action: log.action,
  responsible: log.responsible,
  description: log.description,
  signature: log.signature || null, // Mantém compatibilidade
  signature_json: log.signatureJson || null // Novo campo
});

const mapLogFromDB = (dbLog: any): Log => ({
  id: dbLog.id,
  vehicleId: dbLog.vehicle_id,
  vehiclePrefix: dbLog.vehicle_prefix || '',
  date: dbLog.date,
  action: dbLog.action,
  responsible: dbLog.responsible || '',
  description: dbLog.description || '',
  signature: dbLog.signature,
  signatureJson: dbLog.signature_json
});

// Helper to manually fetch and notify all listeners
const notifyListeners = async () => {
    if (!supabase) return;
    try {
        const { data } = await supabase.from('vehicles').select('*');
        if (data) {
            const mapped = data.map(mapVehicleFromDB);
            vehicleListeners.forEach(listener => listener(mapped));
        }
    } catch (e) {
        console.error("Polling error:", e);
    }
};

export const dbService = {
  // Inicializa sessão temporária (usado pelo MobileAccess com credenciais da URL)
  initTemporarySession: (url: string, key: string) => {
      try {
          supabase = createClient(url, key);
          console.log("Supabase initialized via Temporary Session");
          return true;
      } catch (e) {
          console.error("Failed to init temp session", e);
          return false;
      }
  },

  // Check if connection is actually working AND tables exist
  checkConnection: async (): Promise<{ ok: boolean, message?: string }> => {
    if (!supabase) return { ok: false, message: 'Cliente não inicializado' };
    try {
        // 1. Check vehicles table
        const { error: vError } = await supabase.from('vehicles').select('id').limit(1);
        if (vError) {
             if (vError.code === '42P01') return { ok: false, message: "Tabela 'vehicles' não encontrada. Rode o SQL." };
             if (vError.code === '42501') return { ok: false, message: 'Sem permissão (RLS). Rode o SQL.' };
             return { ok: false, message: vError.message };
        }

        // 2. Check settings table (Crucial for Sgt de Dia)
        const { error: sError } = await supabase.from('settings').select('key').limit(1);
        if (sError) {
             if (sError.code === '42P01') return { ok: false, message: "Tabela 'settings' não encontrada. Rode o SQL." };
             return { ok: false, message: "Erro na tabela Configurações: " + sError.message };
        }

        return { ok: true };
    } catch (e: any) {
        return { ok: false, message: e.message || 'Erro de rede' };
    }
  },

  // Configuration Methods
  validateAndSaveConfig: async (url: string, key: string) => {
    const cleanUrl = url.trim().replace(/\/$/, ""); 
    const cleanKey = key.trim();

    if (!cleanUrl.startsWith('https://')) throw new Error("A URL do projeto deve começar com 'https://'");
    if (cleanKey.length < 20) throw new Error("A chave API parece curta demais.");

    try {
        const tempClient = createClient(cleanUrl, cleanKey);
        const { error } = await tempClient.from('vehicles').select('count', { count: 'exact', head: true });

        if (error) {
            if (error.code === '42P01') {
                // OK, connected but table missing
            } else if (error.code === 'PGRST301' || error.message?.includes('JWT')) {
                 throw new Error("Chave API inválida ou expirada.");
            } else if (error.message?.includes('FetchError') || error.message?.includes('Failed to fetch')) {
                 throw new Error("URL do projeto incorreta ou erro de conexão.");
            }
        }

        localStorage.setItem(STORAGE_KEY_SUPABASE_URL, cleanUrl);
        localStorage.setItem(STORAGE_KEY_SUPABASE_KEY, cleanKey);
        
        initSupabase();
        return true;

    } catch (e: any) {
        throw new Error(e.message || "Erro desconhecido ao conectar com Supabase.");
    }
  },

  hasConfig: () => !!(localStorage.getItem(STORAGE_KEY_SUPABASE_URL) || DEFAULT_URL),

  getConfig: () => ({
      url: localStorage.getItem(STORAGE_KEY_SUPABASE_URL) || DEFAULT_URL,
      key: localStorage.getItem(STORAGE_KEY_SUPABASE_KEY) || DEFAULT_KEY
  }),

  // Subscribe to vehicle changes (Realtime + Aggressive Polling)
  subscribeVehicles: (callback: (vehicles: Vehicle[]) => void) => {
    if (!supabase) {
      callback([]);
      return () => {};
    }

    vehicleListeners.push(callback);
    notifyListeners();

    const channel = supabase
      .channel('public:vehicles')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vehicles' }, () => {
        notifyListeners();
      })
      .subscribe();

    const intervalId = setInterval(() => {
        notifyListeners();
    }, 3000);

    const handleVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
            notifyListeners();
        }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      supabase?.removeChannel(channel);
      vehicleListeners = vehicleListeners.filter(l => l !== callback);
    };
  },

  // NEW METHOD: Get Single Vehicle (For Mobile View)
  getVehicleById: async (id: string): Promise<Vehicle | null> => {
      if (!supabase) return null;
      const { data, error } = await supabase.from('vehicles').select('*').eq('id', id).single();
      if (error || !data) return null;
      return mapVehicleFromDB(data);
  },

  addVehicle: async (vehicle: Omit<Vehicle, 'id'>) => {
    if (!supabase) throw new Error("Sistema offline ou não configurado.");
    
    const { data: existing } = await supabase
        .from('vehicles')
        .select('id')
        .eq('prefix', vehicle.prefix)
        .single();
    
    if (existing) throw new Error("Prefixo já existente no sistema.");

    const newId = crypto.randomUUID();
    const vehicleWithId = { ...vehicle, id: newId };
    
    const { error } = await supabase
        .from('vehicles')
        .insert(mapVehicleToDB(vehicleWithId));

    if (error) throw new Error(error.message);
    
    await dbService.addLog({
      id: crypto.randomUUID(),
      vehicleId: newId,
      vehiclePrefix: vehicle.prefix,
      date: new Date().toISOString(),
      action: 'CADASTRO',
      responsible: 'ADMIN',
      description: `Viatura ${vehicle.prefix} cadastrada.`
    });

    await notifyListeners();
  },

  updateVehicleData: async (vehicleId: string, updates: Partial<Vehicle>) => {
    if (!supabase) throw new Error("Sistema offline.");

    const { error } = await supabase
        .from('vehicles')
        .update(mapVehicleToDB(updates))
        .eq('id', vehicleId);

    if (error) throw new Error(error.message);

    await dbService.addLog({
      id: crypto.randomUUID(),
      vehicleId: vehicleId,
      vehiclePrefix: updates.prefix || 'VTR',
      date: new Date().toISOString(),
      action: 'EDICAO',
      responsible: 'ADMIN',
      description: `Dados da viatura editados.`
    });

    await notifyListeners();
  },

  updateVehicleStatus: async (
    vehicleId: string, 
    vehiclePrefix: string,
    updates: Partial<Vehicle>, 
    logData: Omit<Log, 'id' | 'vehicleId' | 'vehiclePrefix' | 'date'>
  ) => {
    if (!supabase) throw new Error("Sistema offline.");

    const { error } = await supabase
        .from('vehicles')
        .update(mapVehicleToDB(updates))
        .eq('id', vehicleId);

    if (error) throw new Error(error.message);

    await dbService.addLog({
      ...logData,
      id: crypto.randomUUID(),
      vehicleId,
      vehiclePrefix,
      date: new Date().toISOString()
    });

    await notifyListeners();
  },

  addLog: async (log: Log) => {
    if (!supabase) return; 
    const { error } = await supabase.from('logs').insert(mapLogToDB(log));
    if (error) console.error("Erro ao salvar log:", error);
  },

  getLogs: async (): Promise<Log[]> => {
    if (!supabase) return [];
    const { data } = await supabase.from('logs').select('*').order('date', { ascending: false }).limit(100);
    return (data || []).map(mapLogFromDB);
  },

  getFilteredLogs: async (startDate: string, endDate: string): Promise<Log[]> => {
      if (!supabase) return [];
      const startParts = startDate.split('-').map(Number);
      const endParts = endDate.split('-').map(Number);
      const start = new Date(startParts[0], startParts[1] - 1, startParts[2], 0, 0, 0);
      const end = new Date(endParts[0], endParts[1] - 1, endParts[2], 23, 59, 59, 999);

      const { data, error } = await supabase
          .from('logs')
          .select('*')
          .gte('date', start.toISOString())
          .lte('date', end.toISOString())
          .order('date', { ascending: false });

      if (error) throw new Error(error.message);
      return (data || []).map(mapLogFromDB);
  },

  getBackupData: async (): Promise<string> => {
      if (!supabase) throw new Error("Sistema offline ou não configurado.");
      const { data: vehicles, error: vError } = await supabase.from('vehicles').select('*');
      if (vError) throw new Error("Erro ao baixar dados de veículos: " + vError.message);
      const { data: logs, error: lError } = await supabase.from('logs').select('*');
      if (lError) throw new Error("Erro ao baixar dados de logs: " + lError.message);
      const backup = {
          version: '1.0',
          exportedAt: new Date().toISOString(),
          vehicles: vehicles || [],
          logs: logs || []
      };
      return JSON.stringify(backup, null, 2);
  },
  
  getServiceTeam: async (): Promise<ServiceTeam> => {
    if (!supabase) return { sgt: 'NÃO DEFINIDO', fiscal: 'NÃO DEFINIDO' };
    try {
        const { data, error } = await supabase.from('settings').select('*');
        if (error || !data) {
            console.error("Erro ao buscar equipe:", error);
            return { sgt: 'NÃO DEFINIDO', fiscal: 'NÃO DEFINIDO' };
        }
        const settingsMap: any = {};
        data.forEach((item: any) => settingsMap[item.key] = item.value);
        return {
            sgt: settingsMap['sgt_dia'] || 'NÃO DEFINIDO',
            fiscal: settingsMap['fiscal_dia'] || 'NÃO DEFINIDO'
        };
    } catch (e) {
        return { sgt: 'NÃO DEFINIDO', fiscal: 'NÃO DEFINIDO' };
    }
  },

  updateServiceTeam: async (team: ServiceTeam) => {
    if (!supabase) throw new Error("Sistema offline");
    const updates = [
        { key: 'sgt_dia', value: team.sgt },
        { key: 'fiscal_dia', value: team.fiscal }
    ];
    const { error } = await supabase.from('settings').upsert(updates, { onConflict: 'key' });
    if (error) {
        console.error("Erro ao salvar equipe:", error);
        throw new Error("Erro no Banco de Dados: " + error.message);
    }
  }
};