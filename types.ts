
export type UserRole = 'Diretoria' | 'Financeiro' | 'Administrativo' | 'Técnico' | 'Gerência' | 'Sistema';

export type PermissionKey = 
  | 'DASHBOARD_VIEW'
  | 'USUARIOS_SCREEN' | 'USUARIOS_VIEW' | 'USUARIOS_CREATE' | 'USUARIOS_EDIT' | 'USUARIOS_DELETE' | 'USUARIOS_PASSWORD'
  | 'CLIENTES_SCREEN' | 'CLIENTES_VIEW' | 'CLIENTES_CREATE' | 'CLIENTES_EDIT' | 'CLIENTES_DELETE'
  | 'CONTATOS_VIEW' | 'CONTATOS_CREATE' | 'CONTATOS_EDIT' | 'CONTATOS_DELETE'
  | 'CONTRATOS_SCREEN' | 'CONTRATOS_VIEW' | 'CONTRATOS_CREATE' | 'CONTRATOS_EDIT' | 'CONTRATOS_DELETE'
  | 'ITENS_VIEW' | 'ITENS_CREATE' | 'ITENS_DELETE'
  | 'ADITIVOS_VIEW' | 'ADITIVOS_CREATE' | 'ADITIVOS_EDIT' | 'ADITIVOS_DELETE'
  | 'ANEXOS_VIEW' | 'ANEXOS_CREATE' | 'ANEXOS_DELETE'
  | 'NOTIFICACOES_SCREEN' 
  | 'NOTIFICACOES_VENCIMENTOS_VIEW' | 'NOTIFICACOES_VENCIMENTOS_CREATE' | 'NOTIFICACOES_VENCIMENTOS_EDIT' | 'NOTIFICACOES_VENCIMENTOS_DELETE'
  | 'NOTIFICACOES_FATURAMENTO_VIEW' | 'NOTIFICACOES_FATURAMENTO_CREATE' | 'NOTIFICACOES_FATURAMENTO_EDIT' | 'NOTIFICACOES_FATURAMENTO_DELETE'
  | 'PROJETOS_SCREEN' | 'PROJETOS_VIEW' | 'PROJETOS_CREATE' | 'PROJETOS_EDIT' | 'PROJETOS_DELETE'
  | 'FATURAMENTO_SCREEN' | 'FATURAMENTO_VIEW' | 'FATURAMENTO_NF_MANAGE' | 'FATURAMENTO_STATUS_CHANGE'
  | 'RELATORIOS_SCREEN' | 'RELATORIOS_FATURAMENTO_VIEW'
  | 'SEGURANCA_SCREEN';

export interface NotificationAlert {
  id: string;
  reason: string;
  days_threshold: number;
  subject: string;
  content: string;
  recipients: string[]; // IDs of profiles
  external_recipients?: string[]; // E-mails avulsos
  is_active: boolean;
  created_at?: string;
}

export interface RolePermission {
  id: string;
  role: UserRole;
  permission_key: PermissionKey;
  created_at?: string;
}

export interface Profile {
  id: string;
  nome: string;
  matricula: string;
  email: string;
  login?: string;
  role: UserRole;
  created_at?: string;
}

export interface ClientContact {
  id: string;
  client_id: string;
  tipo: 'Administrativo' | 'Financeiro' | 'Técnico';
  nome: string;
  telefone?: string;
  email?: string;
  observacoes?: string;
}

export interface Client {
  id: string;
  razao_social: string;
  cnpj_cpf: string;
  endereco_comercial?: string;
  telefone_principal?: string;
  email_principal?: string;
  client_contacts?: ClientContact[];
  contracts?: Contract[];
}

export type ContractStatus = 'Ativo' | 'Encerrado' | 'Rescindido';
export type ContractOriginType = 'Pregão Eletrônico' | 'Ata de Registro de Preços' | 'Dispensa de Licitação' | 'Inexigibilidade de Licitação';

export interface Contract {
  id: string;
  client_id: string;
  numero_contrato: string;
  objeto: string;
  valor: number;
  data_inicio: string;
  data_fim: string;
  status: ContractStatus;
  pdf_url?: string;
  origem_tipo?: ContractOriginType;
  origem_referencia?: string;
  origem_instrumento_ref?: string;
  origem_data?: string;
  natureza_fabrica_software?: boolean;
  natureza_infraestrutura?: boolean;
  natureza_ged?: boolean;
  natureza_abis?: boolean;
  gestor?: string;
  fiscal?: string;
  suplente?: string;
  email_nf?: string;
  gerente_montreal_id?: string;
  irpj?: number;
  csll?: number;
  pis_pasep?: number;
  cofins?: number;
  ipi?: number;
  icms?: number;
  issqn?: number;
  inss?: number;
  transparencia_fiscal?: string;
  centro_custo?: string;
  dados_bancarios?: string;
  informacoes_contrato?: string;
  created_at?: string;
  clients?: Client;
  gerente_montreal?: Profile;
  projects?: Project[];
  addendums?: Addendum[];
}

export interface MonthlyDoc {
  id: string;
  project_id: string;
  tipo: string;
  documento_url: string;
  referencia_mes_ano: string;
}

export interface Project {
  id: string;
  contract_id: string;
  item_numero: number;
  descricao: string;
  unidade: string;
  quantidade: number;
  valor_unitario: number;
  valor_total: number;
  monthly_docs?: MonthlyDoc[];
}

export interface Addendum {
  id: string;
  contract_id: string;
  tipo_aditivo: 'VIGÊNCIA' | 'REAJUSTE' | 'RESCISÃO';
  referencia: string;
  nome_documento: string;
  data_aditivo: string;
  nova_vigencia?: string;
  valor_aditivo?: number;
  data_rescisao?: string;
  pdf_url: string;
  observacoes?: string;
  created_at?: string;
}

export interface Attachment {
  id: string;
  contract_id: string;
  natureza: 'Termo de Referência' | 'Ata' | 'Apólice' | 'Diário Oficial' | 'Carta' | 'PCMSO' | string;
  nome_documento: string;
  link_url: string;
  data_inclusao: string;
  observacoes?: string;
}

export interface BMM {
  id: string;
  contract_id: string;
  mes_competencia: number;
  ano_competencia: number;
  numero_sequencial: number;
  status?: 'EM ABERTO' | 'EM FATURAMENTO' | 'NF ENVIADA' | 'NF PAGA';
  data_vencimento_nf?: string;
  ordem_servico?: string;
  irpj?: number;
  csll?: number;
  pis_pasep?: number;
  cofins?: number;
  ipi?: number;
  icms?: number;
  issqn?: number;
  inss?: number;
  created_at?: string;
  // Joins opcionais:
  bmm_itens?: BMMItem[];
  nota_fiscal?: NotaFiscal[];
  contracts?: Contract;
}

export interface BMMItem {
  id: string;
  bmm_id: string;
  projetos_id: string;
  quantidade_medida: number;
  valor_unitario: number;
  valor_total_item: number;
  projects?: Project; // item do contrato linkado
}

export interface NotaFiscal {
  id: string;
  bmm_id: string;
  numero_nf: string;
  data_emissao: string;
  data_vencimento: string;
  data_validade?: string;
  link_nf?: string;
  data_pagamento?: string;
  valor_pago?: number;
  status: 'Ativa' | 'Cancelada' | 'PAGA';
  motivo_cancelamento?: string;
  created_at?: string;
}
