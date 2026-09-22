
import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { 
  ChevronLeft, 
  ChevronRight, 
  ChevronDown,
  Save, 
  X,
  FileText,
  User,
  Layers,
  Check,
  Plus,
  Trash2,
  AlertCircle,
  HelpCircle,
  Loader2,
  CheckCircle2,
  Link as LinkIcon,
  DollarSign
} from 'lucide-react';
import { Client, ContractOriginType, Profile, Contract } from '../../types';

interface ContractFormProps {
  contractId?: string; // Opcional: Se presente, modo edição
  initialTab?: Tab;
  onCancel: () => void;
  onSuccess: () => void;
}

type Tab = 'contract' | 'client' | 'projects' | 'taxes';

interface ProjectRow {
  id?: string;
  item_numero: number;
  descricao: string;
  unidade: string;
  quantidade: string;
  valor_unitario: string;
  valor_total: string;
}

export const ContractForm: React.FC<ContractFormProps> = ({ contractId, initialTab, onCancel, onSuccess }) => {
  const [activeTab, setActiveTab] = useState<Tab>(initialTab || 'contract');
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(!!contractId);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [managers, setManagers] = useState<Profile[]>([]);

  const [contractData, setContractData] = useState({
    numero_contrato: '',
    objeto: '',
    valor: '', 
    data_inicio: '',
    data_fim: '',
    client_id: '',
    origem_tipo: '' as any as ContractOriginType,
    origem_referencia: '',
    origem_instrumento_ref: '',
    origem_data: '',
    pdf_url: '',
    natureza_fabrica_software: false,
    natureza_infraestrutura: false,
    natureza_ged: false,
    natureza_abis: false,
    gestor: '',
    fiscal: '',
    suplente: '',
    email_nf: '',
    gerente_montreal_id: '',
    irpj: '0,00',
    csll: '0,00',
    pis_pasep: '0,00',
    cofins: '0,00',
    ipi: '0,00',
    icms: '0,00',
    issqn: '0,00',
    inss: '0,00',
    transparencia_fiscal: '',
    centro_custo: '',
    dados_bancarios: '',
    informacoes_contrato: ''
  });

  const [projects, setProjects] = useState<ProjectRow[]>([
    { item_numero: 1, descricao: '', unidade: '', quantidade: '1.00', valor_unitario: '0,0000', valor_total: '0,00' }
  ]);

  useEffect(() => {
    fetchClients();
    fetchManagers();
    if (contractId) {
      loadContractData();
    }
  }, [contractId]);

  const fetchClients = async () => {
    const { data } = await supabase.from('clients').select('*');
    if (data) setClients(data);
  };

  const fetchManagers = async () => {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('role', 'Gerência')
      .order('nome');
    if (data) setManagers(data);
  };

  const loadContractData = async () => {
    if (!contractId) return;
    setInitialLoading(true);
    try {
      const { data: contract, error: cErr } = await supabase
        .from('contracts')
        .select('*')
        .eq('id', contractId)
        .single();
      
      if (cErr) throw cErr;

      const { data: items, error: iErr } = await supabase
        .from('projects')
        .select('*')
        .eq('contract_id', contractId)
        .order('item_numero');
      
      if (iErr) throw iErr;

      if (contract) {
        setContractData({
          numero_contrato: contract.numero_contrato,
          objeto: contract.objeto,
          valor: formatCurrencyValue(contract.valor),
          data_inicio: contract.data_inicio,
          data_fim: contract.data_fim,
          client_id: contract.client_id,
          origem_tipo: contract.origem_tipo,
          origem_referencia: contract.origem_referencia || '',
          origem_instrumento_ref: contract.origem_instrumento_ref || '',
          origem_data: contract.origem_data || '',
          pdf_url: contract.pdf_url || '',
          natureza_fabrica_software: contract.natureza_fabrica_software || false,
          natureza_infraestrutura: contract.natureza_infraestrutura || false,
          natureza_ged: contract.natureza_ged || false,
          natureza_abis: contract.natureza_abis || false,
          gestor: contract.gestor || '',
          fiscal: contract.fiscal || '',
          suplente: contract.suplente || '',
          email_nf: contract.email_nf || '',
          gerente_montreal_id: contract.gerente_montreal_id || '',
          irpj: formatCurrencyValue(contract.irpj || 0),
          csll: formatCurrencyValue(contract.csll || 0),
          pis_pasep: formatCurrencyValue(contract.pis_pasep || 0),
          cofins: formatCurrencyValue(contract.cofins || 0),
          ipi: formatCurrencyValue(contract.ipi || 0),
          icms: formatCurrencyValue(contract.icms || 0),
          issqn: formatCurrencyValue(contract.issqn || 0),
          inss: formatCurrencyValue(contract.inss || 0),
          transparencia_fiscal: contract.transparencia_fiscal || '',
          centro_custo: contract.centro_custo || '',
          dados_bancarios: contract.dados_bancarios || '',
          informacoes_contrato: contract.informacoes_contrato || ''
        });
      }

      if (items && items.length > 0) {
        setProjects(items.map(item => ({
          id: item.id,
          item_numero: item.item_numero,
          descricao: item.descricao,
          unidade: item.unidade,
          quantidade: formatQuantityValue(item.quantidade),
          valor_unitario: formatCurrencyValue4(item.valor_unitario),
          valor_total: formatCurrencyValue(item.valor_total)
        })));
      }
    } catch (err: any) {
      console.error("Erro ao carregar contrato:", err);
      setStatusMessage({ type: 'error', text: "Erro ao carregar dados do contrato." });
    } finally {
      setInitialLoading(false);
    }
  };

  const formatCurrencyValue = (val: number) => {
    return val.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  };

  const formatCurrencyValue4 = (val: number) => {
    return val.toLocaleString('pt-BR', {
      minimumFractionDigits: 4,
      maximumFractionDigits: 4
    });
  };

  const formatQuantityValue = (val: number) => {
    return val.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).replace(',', '.');
  };

  const formatCurrency = (value: string) => {
    const cleanValue = value.replace(/\D/g, '');
    if (!cleanValue) return '0,00';
    const numberValue = (Number(cleanValue) / 100).toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    return numberValue;
  };

  const formatCurrency4 = (value: string) => {
    const cleanValue = value.replace(/\D/g, '');
    if (!cleanValue) return '0,0000';
    const numberValue = (Number(cleanValue) / 10000).toLocaleString('pt-BR', {
      minimumFractionDigits: 4,
      maximumFractionDigits: 4
    });
    return numberValue;
  };

  const formatQuantity = (value: string) => {
    const cleanValue = value.replace(/\D/g, '');
    if (!cleanValue) return '0.00';
    const numberValue = (Number(cleanValue) / 100);
    return numberValue.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).replace(',', '.');
  };

  const parseCurrencyToNumber = (value: string) => {
    if (!value) return 0;
    const clean = value.replace(/\./g, '').replace(',', '.');
    return parseFloat(clean) || 0;
  };

  const parseQuantityToNumber = (value: string) => {
    if (!value) return 0;
    const clean = value.replace(/\./g, '');
    return (parseFloat(clean) / 100) || 0;
  };

  const calculateTotal = (qty: string, unitPrice: string) => {
    const q = parseQuantityToNumber(qty);
    const v = parseCurrencyToNumber(unitPrice);
    const total = q * v;
    return total.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  };

  const handleProjectChange = (index: number, field: keyof ProjectRow, value: string) => {
    const newProjects = [...projects];
    let processedValue = value;

    if (field === 'unidade') {
      processedValue = value.toUpperCase().replace(/[^A-Z]/g, '');
    } else if (field === 'quantidade') {
      processedValue = formatQuantity(value);
    } else if (field === 'valor_unitario') {
      processedValue = formatCurrency4(value);
    }

    newProjects[index] = { ...newProjects[index], [field]: processedValue } as ProjectRow;

    if (field === 'quantidade' || field === 'valor_unitario') {
      newProjects[index].valor_total = calculateTotal(
        newProjects[index].quantidade,
        newProjects[index].valor_unitario
      );
    }
    setProjects(newProjects);
  };

  const addProjectRow = () => {
    setProjects([...projects, {
      item_numero: projects.length + 1,
      descricao: '',
      unidade: '',
      quantidade: '1.00',
      valor_unitario: '0,0000',
      valor_total: '0,00'
    }]);
  };

  const removeProjectRow = (index: number) => {
    if (projects.length === 1) return;
    const filtered = projects.filter((_, i) => i !== index).map((p, i) => ({
      ...p,
      item_numero: i + 1
    }));
    setProjects(filtered);
  };

  const grandTotal = projects.reduce((acc, curr) => acc + parseCurrencyToNumber(curr.valor_total), 0);

  const secondaryFieldLabel = (() => {
    if (['Pregão Eletrônico', 'Ata de Registro de Preços'].includes(contractData.origem_tipo)) {
      return 'NÚMERO DO INSTRUMENTO';
    }
    if (['Inexigibilidade de Licitação', 'Dispensa de Licitação'].includes(contractData.origem_tipo)) {
      return 'ENQUADRAMENTO LEGAL';
    }
    return null;
  })();

  const validateForm = () => {
    const missingFields: string[] = [];

    // Validação Aba Contrato
    if (!contractData.numero_contrato) missingFields.push("Número do Contrato");
    if (!contractData.objeto) missingFields.push("Objeto do Contrato");
    if (!contractData.origem_tipo) missingFields.push("Amparo Legal");
    if (secondaryFieldLabel && !contractData.origem_referencia) missingFields.push(secondaryFieldLabel);
    if (secondaryFieldLabel && !contractData.origem_instrumento_ref) missingFields.push("Referência do Instrumento");
    if (!contractData.valor || contractData.valor === '0,00') missingFields.push("Valor Global");
    if (!contractData.data_inicio) missingFields.push("Data Início");
    if (!contractData.data_fim) missingFields.push("Data Fim");
    if (!contractData.pdf_url) missingFields.push("Link do Documento");
    if (!contractData.gerente_montreal_id) missingFields.push("Gerente Montreal");

    // Validação Natureza do Contrato
    if (!contractData.natureza_fabrica_software && 
        !contractData.natureza_infraestrutura && 
        !contractData.natureza_ged && 
        !contractData.natureza_abis) {
      missingFields.push("Natureza do Contrato (selecione pelo menos uma)");
    }

    // Validação Aba Cliente
    if (!contractData.client_id) missingFields.push("Seleção do Cliente");

    return missingFields;
  };

  const handleAttemptSave = () => {
    const errors = validateForm();
    if (errors.length > 0) {
      setStatusMessage({ 
        type: 'error', 
        text: `Preencha os campos obrigatórios: ${errors.join(', ')}.` 
      });
      if (errors.some(e => ["Seleção do Cliente"].includes(e))) {
        setActiveTab('client');
      } else {
        setActiveTab('contract');
      }
      return;
    }
    setShowConfirmModal(true);
  };

  const executeSave = async () => {
    setShowConfirmModal(false);
    setLoading(true);
    setStatusMessage(null);

    try {
      const valorNumerico = parseCurrencyToNumber(contractData.valor);
      let savedContractId = contractId;

      const contractPayload = {
        numero_contrato: contractData.numero_contrato,
        objeto: contractData.objeto,
        valor: valorNumerico,
        data_inicio: contractData.data_inicio,
        data_fim: contractData.data_fim,
        client_id: contractData.client_id,
        origem_tipo: contractData.origem_tipo,
        origem_referencia: contractData.origem_referencia || null,
        origem_instrumento_ref: contractData.origem_instrumento_ref || null,
        origem_data: contractData.origem_data || null,
        pdf_url: contractData.pdf_url || null,
        natureza_fabrica_software: contractData.natureza_fabrica_software,
        natureza_infraestrutura: contractData.natureza_infraestrutura,
        natureza_ged: contractData.natureza_ged,
        natureza_abis: contractData.natureza_abis,
        gestor: contractData.gestor || null,
        fiscal: contractData.fiscal || null,
        suplente: contractData.suplente || null,
        email_nf: contractData.email_nf || null,
        gerente_montreal_id: contractData.gerente_montreal_id || null,
        irpj: parseCurrencyToNumber(contractData.irpj),
        csll: parseCurrencyToNumber(contractData.csll),
        pis_pasep: parseCurrencyToNumber(contractData.pis_pasep),
        cofins: parseCurrencyToNumber(contractData.cofins),
        ipi: parseCurrencyToNumber(contractData.ipi),
        icms: parseCurrencyToNumber(contractData.icms),
        issqn: parseCurrencyToNumber(contractData.issqn),
        inss: parseCurrencyToNumber(contractData.inss),
        transparencia_fiscal: contractData.transparencia_fiscal,
        centro_custo: contractData.centro_custo,
        dados_bancarios: contractData.dados_bancarios,
        informacoes_contrato: contractData.informacoes_contrato,
        status: 'Ativo'
      };

      if (contractId) {
        const { error: cErr } = await supabase
          .from('contracts')
          .update(contractPayload)
          .eq('id', contractId);
        if (cErr) throw cErr;
      } else {
        const { data: contract, error: contractErr } = await supabase
          .from('contracts')
          .insert(contractPayload)
          .select()
          .single();
        if (contractErr) throw contractErr;
        savedContractId = contract.id;
      }

      // Obter IDs dos itens que já existem no banco para este contrato
      const { data: existingDbItems } = await supabase
        .from('projects')
        .select('id')
        .eq('contract_id', savedContractId);
      
      const existingDbIds = existingDbItems?.map(i => i.id) || [];
      const validItems = projects.filter(p => p.descricao.trim() !== '');
      const validItemIds = validItems.filter(p => p.id).map(p => p.id);
      
      // Identificar IDs para deletar (estão no banco mas não estão na lista válida atual)
      const idsToDelete = existingDbIds.filter(id => !validItemIds.includes(id));

      if (idsToDelete.length > 0) {
        const { error: delErr } = await supabase
          .from('projects')
          .delete()
          .in('id', idsToDelete);
        
        if (delErr) {
          // Se falhar por restrição (item em uso em medição), informamos o usuário
          if (delErr.code === '23503') {
             throw new Error("Não é possível remover itens que já possuem medições (BMM) vinculadas. Exclua a medição primeiro.");
          }
          throw delErr;
        }
      }

      if (validItems.length > 0) {
        const projectsToSave = validItems.map(p => ({
          id: p.id || crypto.randomUUID(),
          contract_id: savedContractId,
          item_numero: p.item_numero,
          descricao: p.descricao,
          unidade: p.unidade,
          quantidade: parseQuantityToNumber(p.quantidade),
          valor_unitario: parseCurrencyToNumber(p.valor_unitario),
          valor_total: parseCurrencyToNumber(p.valor_total)
        }));

        const { error: projectsErr } = await supabase.from('projects').upsert(projectsToSave);
        if (projectsErr) throw projectsErr;
      }

      setStatusMessage({ 
        type: 'success', 
        text: contractId ? 'Contrato atualizado com sucesso!' : 'Contrato salvo com sucesso!' 
      });
      setTimeout(() => onSuccess(), 2000);
    } catch (error: any) {
      setStatusMessage({ 
        type: 'error', 
        text: "Erro ao salvar: " + (error.message || "Falha na comunicação.") 
      });
    } finally {
      setLoading(false);
    }
  };

  const tabs: { id: Tab; label: string; icon: any }[] = [
    { id: 'contract', label: 'Dados do Contrato', icon: FileText },
    { id: 'client', label: 'Dados do Cliente', icon: User },
    { id: 'projects', label: 'Valores do Contrato', icon: Layers },
    { id: 'taxes', label: 'Tributos', icon: DollarSign },
  ];

  if (initialLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4">
        <Loader2 className="animate-spin text-blue-600" size={40} />
        <p className="text-gray-500 font-bold uppercase text-[10px] tracking-widest">Carregando dados...</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto relative">
      {/* Modal de Confirmação */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-300">
          <div className="bg-white rounded-3xl shadow-2xl border border-blue-50 p-10 max-w-md w-full animate-in zoom-in duration-300 text-center">
            <div className="w-20 h-20 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner">
              <HelpCircle size={40} />
            </div>
            <h3 className="text-2xl font-black text-gray-900 mb-2">{contractId ? 'Confirmar Edição?' : 'Confirmar Cadastro?'}</h3>
            <p className="text-gray-500 font-medium mb-8 leading-relaxed">
              Deseja salvar as alterações do contrato <span className="text-blue-600 font-bold">{contractData.numero_contrato}</span>?
            </p>
            <div className="flex gap-4">
              <button 
                onClick={() => setShowConfirmModal(false)}
                className="flex-1 px-6 py-4 bg-slate-100 text-slate-500 rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-slate-200 transition-all"
              >
                Cancelar
              </button>
              <button 
                onClick={executeSave}
                className="flex-1 px-6 py-4 bg-blue-600 text-white rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-blue-700 transition-all shadow-xl shadow-blue-100"
              >
                Sim, Confirmar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cabeçalho */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-2xl font-black text-gray-900 tracking-tight">{contractId ? 'Editar Contrato' : 'Novo Contrato'}</h2>
          <p className="text-gray-500 font-medium">{contractId ? 'Atualize as informações existentes.' : 'Gestão centralizada de documentos.'}</p>
        </div>
        <button onClick={onCancel} className="p-2 hover:bg-gray-100 rounded-xl text-gray-500 transition-colors">
          <X size={24} />
        </button>
      </div>

      <div className="bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden">
        {/* Abas */}
        <div className="flex border-b border-gray-100 bg-gray-50/50">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 flex items-center justify-center gap-3 py-5 text-xs font-black transition-all border-b-2 uppercase tracking-widest ${
                activeTab === tab.id 
                ? 'border-blue-600 text-blue-700 bg-white' 
                : 'border-transparent text-gray-400 hover:text-gray-600 hover:bg-gray-100/50'
              }`}
            >
              <tab.icon size={18} />
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Mensagens de Status */}
        {statusMessage && (
          <div className={`p-4 mx-10 mt-6 border rounded-2xl flex items-center gap-3 animate-in slide-in-from-top-2 ${
            statusMessage.type === 'success' ? 'bg-emerald-50 border-emerald-100 text-emerald-700' : 'bg-red-50 border-red-100 text-red-700'
          }`}>
            {statusMessage.type === 'success' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
            <p className="text-sm font-bold">{statusMessage.text}</p>
          </div>
        )}

        <div className="p-10">
          {activeTab === 'contract' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div className="space-y-1 md:col-span-2">
                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Número do Contrato *</label>
                <input 
                  type="text" 
                  className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800"
                  placeholder="Ex: 001/2024"
                  value={contractData.numero_contrato}
                  onChange={e => setContractData({...contractData, numero_contrato: e.target.value})}
                />
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Objeto do Contrato *</label>
                <textarea 
                  className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none h-28 font-medium text-gray-800"
                  placeholder="Descrição completa..."
                  value={contractData.objeto}
                  onChange={e => setContractData({...contractData, objeto: e.target.value})}
                />
              </div>

              <div className="space-y-3 md:col-span-2 bg-slate-50/50 p-6 rounded-2xl border border-slate-100">
                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest block mb-2">Natureza do Contrato *</label>
                <div className="flex flex-wrap gap-6">
                  <label className="flex items-center gap-3 cursor-pointer group">
                    <input 
                      type="checkbox" 
                      className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 transition-all cursor-pointer"
                      checked={contractData.natureza_fabrica_software}
                      onChange={e => setContractData({...contractData, natureza_fabrica_software: e.target.checked})}
                    />
                    <span className="text-sm font-bold text-gray-700 group-hover:text-blue-600 transition-colors">Fábrica de Software</span>
                  </label>
                  <label className="flex items-center gap-3 cursor-pointer group">
                    <input 
                      type="checkbox" 
                      className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 transition-all cursor-pointer"
                      checked={contractData.natureza_infraestrutura}
                      onChange={e => setContractData({...contractData, natureza_infraestrutura: e.target.checked})}
                    />
                    <span className="text-sm font-bold text-gray-700 group-hover:text-blue-600 transition-colors">Infraestrutura</span>
                  </label>
                  <label className="flex items-center gap-3 cursor-pointer group">
                    <input 
                      type="checkbox" 
                      className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 transition-all cursor-pointer"
                      checked={contractData.natureza_ged}
                      onChange={e => setContractData({...contractData, natureza_ged: e.target.checked})}
                    />
                    <span className="text-sm font-bold text-gray-700 group-hover:text-blue-600 transition-colors">GED</span>
                  </label>
                  <label className="flex items-center gap-3 cursor-pointer group">
                    <input 
                      type="checkbox" 
                      className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 transition-all cursor-pointer"
                      checked={contractData.natureza_abis}
                      onChange={e => setContractData({...contractData, natureza_abis: e.target.checked})}
                    />
                    <span className="text-sm font-bold text-gray-700 group-hover:text-blue-600 transition-colors">ABIs</span>
                  </label>
                </div>
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Link do Documento *</label>
                <div className="relative">
                  <LinkIcon size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input 
                    required
                    type="text" 
                    placeholder="http://"
                    className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-blue-600"
                    value={contractData.pdf_url}
                    onChange={e => setContractData({...contractData, pdf_url: e.target.value})}
                  />
                </div>
              </div>

              <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Gestor</label>
                  <input 
                    type="text" 
                    className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800"
                    placeholder="Nome do Gestor"
                    value={contractData.gestor}
                    onChange={e => setContractData({...contractData, gestor: e.target.value})}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Fiscal</label>
                  <input 
                    type="text" 
                    className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800"
                    placeholder="Nome do Fiscal"
                    value={contractData.fiscal}
                    onChange={e => setContractData({...contractData, fiscal: e.target.value})}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Suplente</label>
                  <input 
                    type="text" 
                    className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800"
                    placeholder="Nome do Suplente"
                    value={contractData.suplente}
                    onChange={e => setContractData({...contractData, suplente: e.target.value})}
                  />
                </div>
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest">E-mail para envio de NF</label>
                <input 
                  type="email" 
                  className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800"
                  placeholder="email@cliente.com"
                  value={contractData.email_nf}
                  onChange={e => setContractData({...contractData, email_nf: e.target.value})}
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Amparo Legal *</label>
                <div className="relative">
                  <select 
                    className="w-full p-4 pr-10 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none appearance-none font-bold text-gray-800"
                    value={contractData.origem_tipo}
                    onChange={e => setContractData({...contractData, origem_tipo: e.target.value as ContractOriginType})}
                  >
                    <option value="" disabled>-- Selecione --</option>
                    <option value="Pregão Eletrônico">Pregão Eletrônico</option>
                    <option value="Ata de Registro de Preços">Ata de Registro de Preços</option>
                    <option value="Dispensa de Licitação">Dispensa de Licitação</option>
                    <option value="Inexigibilidade de Licitação">Inexigibilidade de Licitação</option>
                  </select>
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
                    <ChevronDown size={18} />
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                {secondaryFieldLabel ? (
                  <div className="animate-in fade-in slide-in-from-left-2">
                    <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest">{secondaryFieldLabel} *</label>
                    <input 
                      type="text" 
                      className="w-full p-4 bg-blue-50/30 border border-blue-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800"
                      value={contractData.origem_referencia}
                      onChange={e => setContractData({...contractData, origem_referencia: e.target.value})}
                    />
                  </div>
                ) : (
                  <div className="h-full bg-slate-50/30 rounded-2xl border border-dashed border-slate-100 flex items-center justify-center">
                    <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest italic">Aguardando Amparo Legal</span>
                  </div>
                )}
              </div>

              <div className="space-y-1">
                 {secondaryFieldLabel ? (
                    <div className="animate-in fade-in slide-in-from-top-2">
                      <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest">REFERÊNCIA DO INSTRUMENTO *</label>
                      <input 
                        type="text" 
                        maxLength={200}
                        className="w-full p-4 bg-blue-50/30 border border-blue-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800"
                        value={contractData.origem_instrumento_ref}
                        onChange={e => setContractData({...contractData, origem_instrumento_ref: e.target.value})}
                      />
                    </div>
                 ) : (
                    <div className="h-full bg-slate-50/30 rounded-2xl border border-dashed border-slate-100 flex items-center justify-center">
                      <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest italic">Aguardando Amparo Legal</span>
                    </div>
                 )}
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Valor Global (R$) *</label>
                <input 
                  type="text" 
                  className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-black text-emerald-700"
                  value={contractData.valor}
                  onChange={e => setContractData({...contractData, valor: formatCurrency(e.target.value)})}
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Data Início *</label>
                <input 
                  type="date" 
                  className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold"
                  value={contractData.data_inicio}
                  onChange={e => setContractData({...contractData, data_inicio: e.target.value})}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Data Fim *</label>
                <input 
                  type="date" 
                  className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold"
                  value={contractData.data_fim}
                  onChange={e => setContractData({...contractData, data_fim: e.target.value})}
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Gerente Montreal *</label>
                <div className="relative">
                  <select 
                    className="w-full p-4 pr-10 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none appearance-none font-bold text-gray-800"
                    value={contractData.gerente_montreal_id}
                    onChange={e => setContractData({...contractData, gerente_montreal_id: e.target.value})}
                  >
                    <option value="" disabled>-- Selecione o Gerente --</option>
                    {managers.map(m => (
                      <option key={m.id} value={m.id}>{m.nome}</option>
                    ))}
                  </select>
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
                    <ChevronDown size={18} />
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Centro de Custo</label>
                <input 
                  type="text" 
                  placeholder="EX: CC-001"
                  className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold"
                  value={contractData.centro_custo}
                  onChange={e => setContractData({...contractData, centro_custo: e.target.value})}
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Dados Bancários para Pagamento</label>
                <textarea 
                  className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium h-32"
                  placeholder="Informações da conta, PIX, etc..."
                  value={contractData.dados_bancarios}
                  onChange={e => setContractData({...contractData, dados_bancarios: e.target.value})}
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Informações do Contrato</label>
                <textarea 
                  className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium h-32"
                  placeholder="Outras informações relevantes..."
                  value={contractData.informacoes_contrato}
                  onChange={e => setContractData({...contractData, informacoes_contrato: e.target.value})}
                />
              </div>
            </div>
          )}

          {activeTab === 'client' && (
            <div className="space-y-6 animate-in fade-in slide-in-from-right-2">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Selecionar Cliente *</label>
                <div className="relative">
                  <select 
                    className="w-full p-4 pr-10 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-900 appearance-none"
                    value={contractData.client_id}
                    onChange={e => setContractData({...contractData, client_id: e.target.value})}
                  >
                    <option value="">-- Escolha --</option>
                    {clients.map(c => (
                      <option key={c.id} value={c.id}>{c.razao_social} ({c.cnpj_cpf})</option>
                    ))}
                  </select>
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
                    <ChevronDown size={18} />
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'projects' && (
            <div className="space-y-6 animate-in fade-in slide-in-from-right-2 duration-300">
              <div className="overflow-x-auto pb-4">
                <table className="w-full border-separate border-spacing-y-3">
                  <thead>
                    <tr>
                      <th className="px-2 w-16">
                        <div className="text-[9px] font-black text-blue-600 uppercase tracking-widest flex justify-center">Nº</div>
                      </th>
                      <th className="px-2">
                        <div className="text-[9px] font-black text-blue-600 uppercase tracking-widest flex justify-center">Descrição</div>
                      </th>
                      <th className="px-2 w-24">
                        <div className="text-[9px] font-black text-blue-600 uppercase tracking-widest flex justify-center">Unidade</div>
                      </th>
                      <th className="px-2 w-40">
                        <div className="text-[9px] font-black text-blue-600 uppercase tracking-widest flex justify-center">Qtd</div>
                      </th>
                      <th className="px-2 w-40">
                        <div className="text-[9px] font-black text-blue-600 uppercase tracking-widest flex justify-center">Unitário (R$)</div>
                      </th>
                      <th className="px-2 w-48">
                        <div className="text-[9px] font-black text-blue-600 uppercase tracking-widest flex justify-center">Total (R$)</div>
                      </th>
                      <th className="w-12"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {projects.map((p, idx) => (
                      <tr key={idx} className="bg-slate-50/50 rounded-2xl overflow-hidden group">
                        <td className="px-2 py-3 text-center">
                          <span className="text-xs font-black text-slate-400 bg-white border border-slate-200 w-8 h-8 rounded-full flex items-center justify-center mx-auto">
                            {p.item_numero}
                          </span>
                        </td>
                        <td className="px-2 py-3">
                          <textarea 
                            rows={5}
                            className="w-full p-3 bg-white border border-slate-100 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-medium text-xs resize-y min-h-[100px]"
                            placeholder="Descrição..."
                            value={p.descricao}
                            onChange={e => handleProjectChange(idx, 'descricao', e.target.value)}
                          />
                        </td>
                        <td className="px-2 py-3">
                          <input 
                            type="text" 
                            className="w-full p-3 bg-white border border-slate-100 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-black text-xs text-center uppercase"
                            value={p.unidade}
                            onChange={e => handleProjectChange(idx, 'unidade', e.target.value)}
                          />
                        </td>
                        <td className="px-2 py-3">
                          <input 
                            type="text" 
                            className="w-full p-3 bg-white border border-slate-100 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-black text-xs text-center"
                            placeholder="0.00"
                            value={p.quantidade}
                            onChange={e => handleProjectChange(idx, 'quantidade', e.target.value)}
                          />
                        </td>
                        <td className="px-2 py-3">
                          <input 
                            type="text" 
                            className="w-full p-3 bg-white border border-slate-100 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-black text-xs text-right"
                            placeholder="0,0000"
                            value={p.valor_unitario}
                            onChange={e => handleProjectChange(idx, 'valor_unitario', e.target.value)}
                          />
                        </td>
                        <td className="px-2 py-3">
                          <input 
                            type="text" 
                            readOnly
                            className="w-full p-3 bg-blue-50/50 border border-blue-100 rounded-xl outline-none font-black text-xs text-right text-blue-700"
                            value={p.valor_total}
                          />
                        </td>
                        <td className="px-2 py-3 text-center">
                          <button 
                            onClick={() => removeProjectRow(idx)}
                            className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {/* Linha de Totalizador */}
                    <tr className="bg-blue-600 rounded-2xl overflow-hidden shadow-lg shadow-blue-100">
                      <td colSpan={5} className="px-4 py-4 text-right">
                        <span className="text-[10px] font-black text-white uppercase tracking-[0.2em]">Somatória Total dos Itens</span>
                      </td>
                      <td className="px-2 py-4 text-right">
                        <span className="text-sm font-black text-white px-3">
                          {grandTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </td>
                      <td></td>
                    </tr>
                  </tbody>
                </table>
              </div>
              
              <button 
                onClick={addProjectRow}
                className="w-full py-4 border-2 border-dashed border-slate-200 rounded-2xl text-slate-400 hover:text-blue-600 hover:border-blue-200 hover:bg-blue-50 transition-all font-black uppercase text-[10px] flex items-center justify-center gap-2"
              >
                <Plus size={16} /> Adicionar Nova Linha
              </button>
            </div>
          )}
          {activeTab === 'taxes' && (
            <div className="space-y-10 animate-in fade-in slide-in-from-right-2 duration-300">
              {/* Grupo Federal */}
              <div className="bg-slate-50/50 p-8 rounded-3xl border border-slate-100">
                <div className="flex items-center gap-3 mb-6">
                  <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest">Tributos Federais (Alíquotas %)</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
                  <div className="space-y-1">
                    <label className="text-sm font-black text-blue-600 uppercase tracking-widest w-full text-center block">IRPJ</label>
                    <input 
                      type="text" 
                      className="w-full p-4 bg-white border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-center"
                      value={contractData.irpj}
                      onChange={e => setContractData({...contractData, irpj: formatCurrency(e.target.value)})}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-black text-blue-600 uppercase tracking-widest w-full text-center block">CSLL</label>
                    <input 
                      type="text" 
                      className="w-full p-4 bg-white border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-center"
                      value={contractData.csll}
                      onChange={e => setContractData({...contractData, csll: formatCurrency(e.target.value)})}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-black text-blue-600 uppercase tracking-widest w-full text-center block">PIS/PASEP</label>
                    <input 
                      type="text" 
                      className="w-full p-4 bg-white border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-center"
                      value={contractData.pis_pasep}
                      onChange={e => setContractData({...contractData, pis_pasep: formatCurrency(e.target.value)})}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-black text-blue-600 uppercase tracking-widest w-full text-center block">COFINS</label>
                    <input 
                      type="text" 
                      className="w-full p-4 bg-white border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-center"
                      value={contractData.cofins}
                      onChange={e => setContractData({...contractData, cofins: formatCurrency(e.target.value)})}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-black text-blue-600 uppercase tracking-widest w-full text-center block">INSS</label>
                    <input 
                      type="text" 
                      className="w-full p-4 bg-white border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-center"
                      value={contractData.inss}
                      onChange={e => setContractData({...contractData, inss: formatCurrency(e.target.value)})}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-black text-blue-600 uppercase tracking-widest w-full text-center block">IPI</label>
                    <input 
                      type="text" 
                      className="w-full p-4 bg-white border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-center"
                      value={contractData.ipi}
                      onChange={e => setContractData({...contractData, ipi: formatCurrency(e.target.value)})}
                    />
                  </div>
                </div>
              </div>

              {/* Grupo Estadual */}
              <div className="bg-slate-50/50 p-8 rounded-3xl border border-slate-100">
                <div className="flex items-center gap-3 mb-6">
                  <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest">Tributos Estaduais (Alíquotas %)</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
                  <div className="space-y-1">
                    <label className="text-sm font-black text-blue-600 uppercase tracking-widest w-full text-center block">ICMS</label>
                    <input 
                      type="text" 
                      className="w-full p-4 bg-white border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-center"
                      value={contractData.icms}
                      onChange={e => setContractData({...contractData, icms: formatCurrency(e.target.value)})}
                    />
                  </div>
                </div>
              </div>

              {/* Grupo Municipal */}
              <div className="bg-slate-50/50 p-8 rounded-3xl border border-slate-100">
                <div className="flex items-center gap-3 mb-6">
                  <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest">Tributos Municipais (Alíquotas %)</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
                  <div className="space-y-1">
                    <label className="text-sm font-black text-blue-600 uppercase tracking-widest w-full text-center block">ISSQN (ISS)</label>
                    <input 
                      type="text" 
                      className="w-full p-4 bg-white border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-center"
                      value={contractData.issqn}
                      onChange={e => setContractData({...contractData, issqn: formatCurrency(e.target.value)})}
                    />
                  </div>
                </div>
              </div>

              {/* Transparência Fiscal */}
              <div className="bg-slate-50/50 p-8 rounded-3xl border border-slate-100">
                <div className="flex items-center gap-3 mb-6">
                  <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest">Transparência Fiscal</h3>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest ml-1">Observações de Transparência</label>
                  <textarea 
                    className="w-full p-4 bg-white border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium h-32"
                    placeholder="Informações sobre transparência fiscal, base de cálculo, etc..."
                    value={contractData.transparencia_fiscal}
                    onChange={e => setContractData({...contractData, transparencia_fiscal: e.target.value})}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="p-10 bg-gray-50/50 border-t border-gray-100 grid grid-cols-1 md:grid-cols-3 items-center gap-6">
          <div className="flex justify-center md:justify-start">
            <button 
              onClick={() => {
                const prevIndex = tabs.findIndex(t => t.id === activeTab) - 1;
                if (prevIndex >= 0) setActiveTab(tabs[prevIndex].id);
              }}
              disabled={activeTab === 'contract'}
              className="flex items-center gap-2 px-6 py-3 text-xs font-black uppercase text-gray-400 hover:text-gray-800 disabled:opacity-0 transition-all"
            >
              <ChevronLeft size={18} /> Etapa Anterior
            </button>
          </div>

          <div className="flex justify-center">
            <button 
              onClick={handleAttemptSave}
              disabled={loading}
              className="flex items-center gap-3 px-12 py-4 bg-emerald-600 text-white rounded-2xl font-black uppercase text-xs hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-200 disabled:bg-gray-400 tracking-widest whitespace-nowrap"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Save size={18} /> {contractId ? 'Salvar Edição' : 'Confirmar Cadastro'}</>}
            </button>
          </div>

          <div className="flex justify-center md:justify-end">
            {activeTab !== 'taxes' && (
              <button 
                onClick={() => {
                  const nextIndex = tabs.findIndex(t => t.id === activeTab) + 1;
                  if (nextIndex < tabs.length) setActiveTab(tabs[nextIndex].id);
                }}
                className="flex items-center gap-2 px-10 py-4 bg-blue-600 text-white rounded-2xl font-black uppercase text-xs hover:bg-blue-700 transition-all shadow-xl shadow-blue-200 tracking-widest"
              >
                Próximo Passo <ChevronRight size={18} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
