
export enum VehicleType {
  CARRO = 'CARRO',
  MOTO = 'MOTO',
  CAMINHONETE = 'CAMINHONETE',
  CAMINHAO = 'CAMINHÃO',
  VAN = 'VAN',
  ONIBUS = 'ÔNIBUS',
  AMBULANCIA = 'AMBULÂNCIA',
  TRATOR = 'TRATOR',
  GIRO_ZERO = 'GIRO ZERO (MINI TRATOR)',
  IMPLEMENTO = 'IMPLEMENTO'
}

export enum VehicleStatus {
  DISPONIVEL = 'DISPONIVEL',     // Verde
  SOLICITADO = 'SOLICITADO',     // Laranja (Aguardando Liberação)
  MISSAO = 'MISSAO',             // Amarelo (Em missão)
  MANUTENCAO = 'MANUTENCAO',     // Vermelho
  LAVAGEM = 'LAVAGEM',           // Azul
  CHAVE_FORA = 'CHAVE_FORA',     // Amarelo
  INDISPONIVEL = 'INDISPONIVEL', // Cinza
  BAIXADA = 'BAIXADA'            // Arquivada
}

export interface Vehicle {
  id: string;
  prefix: string;
  clavicularioNumber: string;
  name: string;
  type: VehicleType;
  plate: string;
  originOrSector?: string;
  status: VehicleStatus;
  keyOut: boolean;
  keyWith: string; 
  lastExit: string | null;
  lastEntry: string | null;
  observations: string;
  currentMission?: string;
  currentDestination?: string;
}

export interface Log {
  id: string;
  vehicleId: string;
  vehiclePrefix: string;
  date: string; 
  action: 'RETIRADA' | 'DEVOLUCAO' | 'MANUTENCAO' | 'LAVAGEM' | 'CADASTRO' | 'EDICAO' | 'ARQUIVAMENTO' | 'REATIVACAO' | 'SOLICITACAO' | 'LIBERACAO' | 'REJEICAO';
  responsible: string;
  description: string;
  signature?: string; // Mantido para compatibilidade (mas será vazio)
  signatureJson?: string; // Novo campo JSON
}

export interface ServiceTeam {
  sgt: string;
  fiscal: string;
}

export const StatusLabels: Record<VehicleStatus, string> = {
  [VehicleStatus.DISPONIVEL]: 'DISPONÍVEL',
  [VehicleStatus.SOLICITADO]: 'AGUARDANDO LIBERAÇÃO',
  [VehicleStatus.MISSAO]: 'EM MISSÃO',
  [VehicleStatus.MANUTENCAO]: 'MANUTENÇÃO',
  [VehicleStatus.LAVAGEM]: 'LAVAGEM',
  [VehicleStatus.CHAVE_FORA]: 'CHAVE FORA',
  [VehicleStatus.INDISPONIVEL]: 'INDISPONÍVEL',
  [VehicleStatus.BAIXADA]: 'ARQUIVADA / DEVOLVIDA'
};

export const StatusColors: Record<VehicleStatus, string> = {
  [VehicleStatus.DISPONIVEL]: 'bg-green-600',
  [VehicleStatus.SOLICITADO]: 'bg-orange-600',
  [VehicleStatus.MISSAO]: 'bg-yellow-400', // Amarelo Vibrante
  [VehicleStatus.MANUTENCAO]: 'bg-red-600',
  [VehicleStatus.LAVAGEM]: 'bg-blue-600',
  [VehicleStatus.CHAVE_FORA]: 'bg-yellow-500',
  [VehicleStatus.INDISPONIVEL]: 'bg-gray-600',
  [VehicleStatus.BAIXADA]: 'bg-slate-400'
};