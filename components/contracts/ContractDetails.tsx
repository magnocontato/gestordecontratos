
import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { 
  ChevronLeft, 
  ChevronRight,
  Calendar, 
  DollarSign, 
  Building2, 
  Layers, 
  Plus, 
  FileText, 
  Link as LinkIcon,
  Trash2,
  Clock,
  History,
  FileBadge,
  Scale,
  Hash,
  Info,
  Smartphone,
  Eye,
  AlertTriangle,
  Loader2,
  ExternalLink,
  X,
  Edit
} from 'lucide-react';
import { Contract, Project, Addendum, Attachment, PermissionKey } from '../../types';
import { AddendumFormModal } from './AddendumFormModal';
import { AttachmentFormModal } from './AttachmentFormModal';
import { formatLocalDate } from '../../src/utils/dateUtils';

interface ContractDetailsProps {
  contractId: string;
  onBack: () => void;
  onEditItems: (id: string) => void;
  hasPermission: (key: PermissionKey) => boolean;
  checkPermission: (key: PermissionKey) => boolean;
}

export const ContractDetails: React.FC<ContractDetailsProps> = ({ contractId, onBack, onEditItems, hasPermission, checkPermission }) => {
  const [contract, setContract] = useState<Contract | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [addendums, setAddendums] = useState<Addendum[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [bmms, setBmms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'info' | 'projects' | 'addendums' | 'docs'>('info');
  const [showAddAddendum, setShowAddAddendum] = useState(false);
  const [showAddAttachment, setShowAddAttachment] = useState(false);
  const [addendumToDelete, setAddendumToDelete] = useState<Addendum | null>(null);
  const [attachmentToDelete, setAttachmentToDelete] = useState<Attachment | null>(null);
  const [selectedAddendum, setSelectedAddendum] = useState<Addendum | null>(null);
  const [addendumToEdit, setAddendumToEdit] = useState<Addendum | null>(null);

  useEffect(() => {
    fetchContractData();
  }, [contractId]);

  const fetchContractData = async () => {
    setLoading(true);
    try {
      const [contractRes, projectsRes, addendumsRes, attachmentsRes, bmmRes] = await Promise.all([
        supabase.from('contracts').select('*, clients(*), gerente_montreal:profiles(*)').eq('id', contractId).single(),
        supabase.from('projects').select('*, monthly_docs(*)').eq('contract_id', contractId),
        supabase.from('addendums').select('*').eq('contract_id', contractId).order('data_aditivo', { ascending: false }),
        supabase.from('attachments').select('*').eq('contract_id', contractId).order('nome_documento', { ascending: true }),
        supabase.from('bmm').select('id, bmm_itens(valor_total_item)').eq('contract_id', contractId)
      ]);

      if (contractRes.data) setContract(contractRes.data);
      if (projectsRes.data) setProjects(projectsRes.data.sort((a, b) => a.item_numero - b.item_numero));
      if (addendumsRes.data) setAddendums(addendumsRes.data);
      if (attachmentsRes.data) setAttachments(attachmentsRes.data);
      if (bmmRes.data) setBmms(bmmRes.data);
    } catch (error) {
      console.error("Erro ao carregar detalhes:", error);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(val);
  };

  const formatCNPJ = (val: string) => {
    if (!val) return '---';
    const digits = val.replace(/\D/g, '');
    if (digits.length === 14) {
      return digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
    }
    return val;
  };

  const formatPhone = (val: string) => {
    if (!val) return '---';
    const digits = val.replace(/\D/g, '');
    if (digits.length === 11) return digits.replace(/^(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3");
    if (digits.length === 10) return digits.replace(/^(\d{2})(\d{4})(\d{4})$/, "($1) $2-$3");
    return val;
  };

  // --- LÓGICA DE NEGÓCIO DINÂMICA ---
  
  // 1. Valor Atualizado: Soma dos Itens Registrados
  const originalValue = Number(contract?.valor || 0);
  const updatedValue = projects.reduce((acc, curr) => acc + Number(curr.valor_total || 0), 0);

  const measuredValue = bmms.reduce((acc, b) => {
    const bmmTotal = (b.bmm_itens || []).reduce((sum: number, item: any) => sum + Number(item.valor_total_item || 0), 0) || 0;
    return acc + bmmTotal;
  }, 0);
  const saldo = updatedValue - measuredValue;

  // 2. Vigência Dinâmica: Rescisão > Último Aditivo Vigência > Data Original
  const rescisaoAditivo = addendums.find(a => a.tipo_aditivo === 'RESCISÃO');
  const vigenciaAditivos = addendums
    .filter(a => a.tipo_aditivo === 'VIGÊNCIA' && a.nova_vigencia)
    .sort((a, b) => new Date(b.created_at || b.data_aditivo).getTime() - new Date(a.created_at || a.data_aditivo).getTime());
  
  const finalEndDate = rescisaoAditivo?.data_rescisao 
    ? rescisaoAditivo.data_rescisao 
    : (vigenciaAditivos.length > 0 ? vigenciaAditivos[0].nova_vigencia : contract?.data_fim);

  // 3. Status Dinâmico
  const finalStatus = (() => {
    if (rescisaoAditivo) return 'Rescindido';
    
    if (finalEndDate) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const endDate = new Date(finalEndDate);
      if (today > endDate) return 'Inativo';
    }
    
    return contract?.status || 'Ativo';
  })();

  // 4. Alerta de Vencimento
  const daysRemaining = finalEndDate ? Math.ceil((new Date(finalEndDate).getTime() - new Date().getTime()) / (1000 * 3600 * 24)) : null;
  const isExpiringSoon = daysRemaining !== null && daysRemaining <= 30 && daysRemaining > 0 && finalStatus === 'Ativo';

  const executeDeleteAddendum = async () => {
    if (!addendumToDelete) return;
    if (!checkPermission('ADITIVOS_DELETE')) return;
    try {
      const { error } = await supabase.from('addendums').delete().eq('id', addendumToDelete.id);
      if (error) throw error;
      setAddendumToDelete(null);
      fetchContractData();
    } catch (e: any) {
      alert("Erro ao excluir: " + e.message);
    }
  };

  const executeDeleteAttachment = async () => {
    if (!attachmentToDelete) return;
    if (!checkPermission('ANEXOS_DELETE')) return;
    try {
      const { error } = await supabase.from('attachments').delete().eq('id', attachmentToDelete.id);
      if (error) throw error;
      setAttachmentToDelete(null);
      fetchContractData();
    } catch (e: any) {
      alert("Erro ao excluir anexo: " + e.message);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
    </div>
  );
  
  if (!contract) return <div className="p-12 text-center text-red-500 font-bold">Contrato não encontrado.</div>;

  const client = (contract as any).clients;

  const secondaryFieldLabel = (() => {
    const tipo = contract.origem_tipo;
    if (['Pregão Eletrônico', 'Ata de Registro de Preços'].includes(tipo || '')) return 'NÚMERO DO INSTRUMENTO';
    if (['Inexigibilidade de Licitação', 'Dispensa de Licitação'].includes(tipo || '')) return 'ENQUADRAMENTO LEGAL';
    return 'DADOS DA ORIGEM';
  })();

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Modais */}
      {showAddAddendum && (
        <AddendumFormModal 
          contractId={contractId} 
          onClose={() => setShowAddAddendum(false)} 
          onSuccess={() => { setShowAddAddendum(false); fetchContractData(); }} 
        />
      )}

      {showAddAttachment && (
        <AttachmentFormModal 
          contractId={contractId} 
          onClose={() => setShowAddAttachment(false)} 
          onSuccess={() => { setShowAddAttachment(false); fetchContractData(); }} 
        />
      )}

      {addendumToEdit && (
        <AddendumFormModal 
          contractId={contractId} 
          addendum={addendumToEdit}
          onClose={() => setAddendumToEdit(null)} 
          onSuccess={() => { setAddendumToEdit(null); fetchContractData(); }} 
        />
      )}

      {/* Modal Visualização Aditivo (Ver Informações) */}
      {selectedAddendum && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-3xl shadow-2xl p-8 max-w-lg w-full animate-in zoom-in">
             <div className="flex justify-between items-center mb-6">
               <h3 className="text-lg font-black text-gray-900 uppercase tracking-widest">Detalhes do Aditivo</h3>
               <button onClick={() => setSelectedAddendum(null)}><X size={20} className="text-gray-400" /></button>
             </div>
             <div className="space-y-4 text-sm">
                <div className="flex justify-between border-b pb-2"><span className="text-gray-400 font-bold uppercase text-[10px]">Tipo:</span> <span className="font-black text-blue-600">{selectedAddendum.tipo_aditivo}</span></div>
                <div className="flex justify-between border-b pb-2"><span className="text-gray-400 font-bold uppercase text-[10px]">Referência:</span> <span className="font-black">{selectedAddendum.referencia}</span></div>
                <div className="flex justify-between border-b pb-2"><span className="text-gray-400 font-bold uppercase text-[10px]">Documento:</span> <span className="font-black">{selectedAddendum.nome_documento}</span></div>
                <div className="flex justify-between border-b pb-2"><span className="text-gray-400 font-bold uppercase text-[10px]">Data:</span> <span className="font-black">{formatLocalDate(selectedAddendum.data_aditivo)}</span></div>
                
                {/* Campos Dinâmicos conforme o Tipo de Aditivo */}
                {selectedAddendum.tipo_aditivo === 'REAJUSTE' && (
                  <div className="flex justify-between border-b pb-2">
                    <span className="text-emerald-600 font-bold uppercase text-[10px]">Valor do Aditivo:</span> 
                    <span className="font-black text-emerald-700">{formatCurrency(selectedAddendum.valor_aditivo || 0)}</span>
                  </div>
                )}
                
                {selectedAddendum.tipo_aditivo === 'VIGÊNCIA' && (
                  <div className="flex justify-between border-b pb-2">
                    <span className="text-orange-600 font-bold uppercase text-[10px]">Nova Data Fim:</span> 
                    <span className="font-black text-orange-700">
                      {formatLocalDate(selectedAddendum.nova_vigencia)}
                    </span>
                  </div>
                )}

                {selectedAddendum.tipo_aditivo === 'RESCISÃO' && (
                  <div className="flex justify-between border-b pb-2">
                    <span className="text-red-600 font-bold uppercase text-[10px]">Data da Rescisão:</span> 
                    <span className="font-black text-red-700">
                      {formatLocalDate(selectedAddendum.data_rescisao)}
                    </span>
                  </div>
                )}

                <div className="p-4 bg-slate-50 rounded-xl">
                  <span className="text-gray-400 font-bold uppercase text-[10px] block mb-2">Justificativa:</span>
                  <p className="font-medium text-gray-700 italic">{selectedAddendum.observacoes || 'Nenhuma observação informada.'}</p>
                </div>
             </div>
             <button onClick={() => setSelectedAddendum(null)} className="w-full mt-8 py-3 bg-slate-100 rounded-xl font-black text-[10px] uppercase tracking-widest text-slate-500">Fechar Janela</button>
          </div>
        </div>
      )}

      {/* Modal Exclusão Aditivo (Excluir Registro) */}
      {addendumToDelete && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-3xl shadow-2xl p-8 max-w-md w-full animate-in zoom-in text-center">
             <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse"><AlertTriangle size={32} /></div>
             <h3 className="text-xl font-black text-gray-900 mb-2">Confirmar Exclusão?</h3>
             <p className="text-sm text-gray-500 font-medium mb-8">Esta ação removerá o aditivo <span className="font-bold text-red-600">{addendumToDelete.referencia}</span> permanentemente.</p>
             <div className="flex gap-4">
               <button onClick={() => setAddendumToDelete(null)} className="flex-1 py-4 bg-slate-100 rounded-2xl font-black text-[10px] uppercase tracking-widest text-slate-500">Manter Aditivo</button>
               <button onClick={executeDeleteAddendum} className="flex-1 py-4 bg-red-600 rounded-2xl font-black text-[10px] uppercase tracking-widest text-white shadow-xl shadow-red-100">Excluir Agora</button>
             </div>
          </div>
        </div>
      )}

      {/* Modal Exclusão Anexo */}
      {attachmentToDelete && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-3xl shadow-2xl p-8 max-w-md w-full animate-in zoom-in text-center">
             <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse"><AlertTriangle size={32} /></div>
             <h3 className="text-xl font-black text-gray-900 mb-2">Excluir Anexo?</h3>
             <p className="text-sm text-gray-500 font-medium mb-8">O documento <span className="font-bold text-red-600">{attachmentToDelete.nome_documento}</span> será removido permanentemente.</p>
             <div className="flex gap-4">
               <button onClick={() => setAttachmentToDelete(null)} className="flex-1 py-4 bg-slate-100 rounded-2xl font-black text-[10px] uppercase tracking-widest text-slate-500">Cancelar</button>
               <button onClick={executeDeleteAttachment} className="flex-1 py-4 bg-red-600 rounded-2xl font-black text-[10px] uppercase tracking-widest text-white shadow-xl shadow-red-100">Excluir</button>
             </div>
          </div>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="p-2.5 hover:bg-white rounded-xl border border-gray-200 text-gray-500 transition-all shadow-sm">
            <ChevronLeft size={20} />
          </button>
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-2xl font-black text-gray-900 tracking-tight">{contract.numero_contrato}</h2>
              <span className={`px-3 py-1 rounded-lg text-xs font-black uppercase tracking-widest ${
                finalStatus === 'Ativo' ? 'bg-emerald-100 text-emerald-700' : 
                finalStatus === 'Rescindido' ? 'bg-red-100 text-red-700' : 
                finalStatus === 'Inativo' ? 'bg-amber-100 text-amber-700' :
                'bg-gray-100 text-gray-700'
              }`}>
                {finalStatus}
              </span>
              {isExpiringSoon && (
                <span className="flex items-center gap-1 px-3 py-1 bg-amber-500 text-white rounded-lg text-[10px] font-black uppercase tracking-widest animate-pulse">
                  <AlertTriangle size={12} /> Vencimento Próximo
                </span>
              )}
            </div>
            <p className="text-gray-400 text-sm font-medium">Cadastrado em {formatLocalDate(contract.created_at)}</p>
          </div>
        </div>
      </div>

      {isExpiringSoon && (
        <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl flex items-start gap-4 animate-in slide-in-from-top-2 duration-500">
          <div className="w-10 h-10 bg-amber-500 text-white rounded-xl flex items-center justify-center shrink-0 shadow-lg shadow-amber-200">
            <AlertTriangle size={20} />
          </div>
          <div>
            <h4 className="text-sm font-black text-amber-900 uppercase tracking-tight">Atenção: Contrato Próximo ao Vencimento</h4>
            <p className="text-xs text-amber-700 font-medium mt-1">
              Este contrato possui apenas <span className="font-black underline">{daysRemaining} dias</span> de vigência restante. 
              Considere iniciar o processo de aditamento de vigência ou renovação se necessário.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
            <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-6 flex items-center gap-2">
              <Building2 size={14} className="text-blue-500" /> Identificação do Cliente
            </h3>
            <div className="space-y-5">
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                <p className="font-black text-gray-900 text-lg leading-tight mb-1">{client?.razao_social}</p>
                <p className="text-xs font-bold text-slate-400">{formatCNPJ(client?.cnpj_cpf)}</p>
              </div>
              <div className="space-y-3 pl-2">
                <div className="flex items-center gap-3 text-sm font-medium text-gray-600">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600"><FileBadge size={16}/></div>
                  <span className="truncate">{client?.email_principal || 'N/A'}</span>
                </div>
                <div className="flex items-center gap-3 text-sm font-medium text-gray-600">
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600"><Smartphone size={16}/></div>
                  <span>{formatPhone(client?.telefone_principal)}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
            <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-6 flex items-center gap-2">
              <DollarSign size={14} className="text-emerald-500" /> Visão Econômica
            </h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-emerald-50 rounded-xl">
                <span className="text-xs font-bold text-emerald-700 uppercase">Valor Atualizado</span>
                <span className="font-black text-emerald-900 text-lg">{formatCurrency(updatedValue)}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-blue-50 rounded-xl">
                <span className="text-xs font-bold text-blue-700 uppercase">Saldo Contratual</span>
                <span className="font-black text-blue-900 text-lg">{formatCurrency(saldo)}</span>
              </div>
              <div className="flex items-center justify-between px-2 text-[10px] font-black uppercase text-gray-400">
                <span>Valor Base Original:</span>
                <span className="text-gray-900">{formatCurrency(originalValue)}</span>
              </div>
              
              <div className="pt-3 border-t space-y-2">
                <div className="flex items-center justify-between px-2 text-sm">
                  <span className="text-gray-500 font-medium">Data Fim do Contrato</span>
                  <span className="font-bold text-gray-900">
                    {formatLocalDate(finalEndDate)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-2 text-sm">
                  <span className="text-gray-500 font-medium">Dias Restantes</span>
                  <span className={`font-bold ${isExpiringSoon ? 'text-red-600 animate-pulse' : 'text-orange-600'}`}>
                    {daysRemaining !== null ? Math.max(0, daysRemaining) : '---'} dias
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
            <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-6 flex items-center gap-2">
              <DollarSign size={14} className="text-indigo-500" /> Tributos
            </h3>
            <div className="space-y-3">
              {[
                { label: 'IRPJ', value: contract.irpj },
                { label: 'CSLL', value: contract.csll },
                { label: 'PIS/PASEP', value: contract.pis_pasep },
                { label: 'COFINS', value: contract.cofins },
                { label: 'IPI', value: contract.ipi },
                { label: 'ICMS', value: contract.icms },
                { label: 'ISSQN (ISS)', value: contract.issqn },
                { label: 'INSS', value: contract.inss }
              ].filter(t => t.value !== undefined && t.value !== null && t.value > 0).map((t, idx) => (
                <div key={idx} className="flex items-center justify-between px-2 text-sm border-b border-slate-50 pb-2 last:border-0 last:pb-0">
                  <span className="text-gray-500 font-medium text-[10px] uppercase tracking-wider">{t.label}</span>
                  <span className="font-black text-slate-900">{t.value?.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%</span>
                </div>
              ))}
              {![contract.irpj, contract.csll, contract.pis_pasep, contract.cofins, contract.ipi, contract.icms, contract.issqn, contract.inss].some(v => v !== undefined && v !== null && v > 0) && (
                <p className="text-center text-xs text-gray-400 italic py-2">Nenhum tributo cadastrado.</p>
              )}
            </div>
          </div>

          {contract.transparencia_fiscal && (
            <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
              <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                <Info size={14} className="text-blue-500" /> Transparência Fiscal
              </h3>
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                <p className="text-[11px] font-medium text-slate-600 whitespace-pre-wrap leading-relaxed">
                  {contract.transparencia_fiscal}
                </p>
              </div>
            </div>
          )}

          <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
            <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-4 flex items-center gap-2">
              <FileBadge size={14} className="text-blue-500" /> Gerente Montreal
            </h3>
            <div className="p-4 bg-blue-50 rounded-xl border border-blue-100">
              <p className="text-sm font-black text-blue-900 uppercase tracking-tight">
                {contract?.gerente_montreal?.nome || 'Não definido'}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden min-h-[500px]">
            <div className="flex border-b border-gray-100 bg-gray-50/50">
              {[
                { id: 'info', label: 'Geral', icon: FileText, permission: 'CONTRATOS_VIEW' as PermissionKey },
                { id: 'projects', label: 'Valores do Contrato', icon: Layers, permission: 'ITENS_VIEW' as PermissionKey },
                { id: 'addendums', label: 'Aditivos', icon: History, permission: 'ADITIVOS_VIEW' as PermissionKey },
                { id: 'docs', label: 'Outros Documentos', icon: LinkIcon, permission: 'ANEXOS_VIEW' as PermissionKey }
              ].filter(tab => hasPermission(tab.permission)).map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex-1 flex items-center justify-center gap-3 py-5 text-sm font-black transition-all border-b-2 uppercase tracking-tighter ${
                    activeTab === tab.id ? 'border-blue-600 text-blue-700 bg-white' : 'border-transparent text-gray-400 hover:text-gray-600 hover:bg-gray-100/50'
                  }`}
                >
                  <tab.icon size={16} />
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="p-8">
              {activeTab === 'info' && (
                <div className="space-y-8 animate-in slide-in-from-left-4 duration-300">
                  <div className="space-y-3">
                    <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest">Objeto do Contrato</h4>
                    <p className="text-gray-800 leading-relaxed font-medium bg-slate-50 p-6 rounded-2xl border border-slate-100 shadow-inner">{contract.objeto}</p>
                  </div>

                  <div className="space-y-3">
                    <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest">Natureza do Contrato</h4>
                    <div className="flex flex-wrap gap-3">
                      {contract.natureza_fabrica_software && <span className="px-3 py-1.5 bg-blue-50 text-blue-700 rounded-lg text-[10px] font-black uppercase tracking-widest border border-blue-100">Fábrica de Software</span>}
                      {contract.natureza_infraestrutura && <span className="px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-lg text-[10px] font-black uppercase tracking-widest border border-indigo-100">Infraestrutura</span>}
                      {contract.natureza_ged && <span className="px-3 py-1.5 bg-violet-50 text-violet-700 rounded-lg text-[10px] font-black uppercase tracking-widest border border-violet-100">GED</span>}
                      {contract.natureza_abis && <span className="px-3 py-1.5 bg-purple-50 text-purple-700 rounded-lg text-[10px] font-black uppercase tracking-widest border border-purple-100">ABIs</span>}
                    </div>
                  </div>

                  {contract.pdf_url && (
                    <div className="space-y-3">
                      <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest">Link do Documento</h4>
                      <a 
                        href={contract.pdf_url} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 p-4 bg-blue-50 border border-blue-100 rounded-2xl text-blue-700 font-black uppercase text-xs hover:bg-blue-100 transition-all shadow-sm group"
                      >
                        <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-200 group-hover:scale-110 transition-transform">
                          <ExternalLink size={20} />
                        </div>
                        <span>Visualizar Documento do Contrato</span>
                        <ChevronRight size={18} className="ml-auto text-blue-300" />
                      </a>
                    </div>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="p-5 bg-white rounded-2xl border border-gray-100 shadow-sm flex items-start gap-4">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0"><Scale size={20} /></div>
                      <div>
                        <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Amparo Legal</h4>
                        <p className="text-gray-900 font-black text-base">{contract.origem_tipo || 'Não informado'}</p>
                      </div>
                    </div>
                    <div className="p-5 bg-white rounded-2xl border border-gray-100 shadow-sm flex items-start gap-4">
                      <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0"><Hash size={20} /></div>
                      <div>
                        <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">{secondaryFieldLabel}</h4>
                        <p className="text-gray-900 font-black text-base">{contract.origem_referencia || '---'}</p>
                      </div>
                    </div>
                    <div className="p-5 bg-white rounded-2xl border border-gray-100 shadow-sm md:col-span-2">
                      <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3 text-center">Janela de Vigência Atualizada</h4>
                      <div className="flex items-center justify-center gap-6 text-gray-900 font-black">
                        <div className="flex flex-col items-center">
                          <span className="text-[9px] uppercase text-gray-400 mb-1">Início</span>
                          <span className="text-sm px-4 py-1.5 bg-gray-50 border border-gray-100 rounded-xl">{formatLocalDate(contract.data_inicio)}</span>
                        </div>
                        <ChevronRight size={20} className="text-gray-300 mt-4" />
                        <div className="flex flex-col items-center">
                          <span className="text-[9px] uppercase text-gray-400 mb-1">Fim Oficial</span>
                          <span className={`text-sm px-4 py-1.5 border rounded-xl ${vigenciaAditivos.length > 0 || rescisaoAditivo ? 'bg-orange-50 border-orange-200 text-orange-700' : 'bg-gray-50 border-gray-100'}`}>
                            {formatLocalDate(finalEndDate)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="p-5 bg-white rounded-2xl border border-gray-100 shadow-sm">
                      <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Gestor</h4>
                      <p className="text-gray-900 font-black text-base">{contract.gestor || '---'}</p>
                    </div>
                    <div className="p-5 bg-white rounded-2xl border border-gray-100 shadow-sm">
                      <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Fiscal</h4>
                      <p className="text-gray-900 font-black text-base">{contract.fiscal || '---'}</p>
                    </div>
                    <div className="p-5 bg-white rounded-2xl border border-gray-100 shadow-sm">
                      <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Suplente</h4>
                      <p className="text-gray-900 font-black text-base">{contract.suplente || '---'}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="p-5 bg-white rounded-2xl border border-gray-100 shadow-sm">
                      <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">E-mail para envio de NF</h4>
                      <p className="text-gray-900 font-black text-base">{contract.email_nf || '---'}</p>
                    </div>
                    <div className="p-5 bg-white rounded-2xl border border-gray-100 shadow-sm">
                      <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Centro de Custo</h4>
                      <p className="text-gray-900 font-black text-base">{contract.centro_custo || '---'}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="p-5 bg-white rounded-2xl border border-gray-100 shadow-sm">
                      <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Dados Bancários para Pagamento</h4>
                      <p className="text-gray-800 font-medium text-sm whitespace-pre-wrap">{contract.dados_bancarios || '---'}</p>
                    </div>
                    <div className="p-5 bg-white rounded-2xl border border-gray-100 shadow-sm">
                      <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Informações do Contrato</h4>
                      <p className="text-gray-800 font-medium text-sm whitespace-pre-wrap">{contract.informacoes_contrato || '---'}</p>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'projects' && (
                <div className="space-y-6 animate-in slide-in-from-right-4">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-sm font-black text-gray-900 uppercase">Itens Registrados ({projects.length})</h4>
                    {hasPermission('CONTRATOS_EDIT') && (
                      <button 
                        onClick={() => onEditItems(contractId)} 
                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase hover:bg-blue-700 transition-all shadow-lg shadow-blue-200"
                      >
                        <Plus size={14} /> Editar Itens
                      </button>
                    )}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse border border-black text-left text-[11px]">
                      <thead className="bg-gray-100 font-black text-gray-700 uppercase">
                        <tr>
                          <th className="border border-black px-3 py-2 text-center w-12">Nº</th>
                          <th className="border border-black px-3 py-2">Descrição Serviços/Produtos</th>
                          <th className="border border-black px-3 py-2 text-center w-16">Unid</th>
                          <th className="border border-black px-3 py-2 text-center w-12">Qtd</th>
                          <th className="border border-black px-3 py-2 text-right w-28">Unitário</th>
                          <th className="border border-black px-3 py-2 text-right w-28">Total</th>
                        </tr>
                      </thead>
                      <tbody className="font-medium text-gray-800">
                        {projects.map((p) => (
                          <tr key={p.id}>
                            <td className="border border-black px-3 py-2 text-center font-bold">{p.item_numero}</td>
                            <td className="border border-black px-3 py-2">{p.descricao}</td>
                            <td className="border border-black px-3 py-2 text-center">{p.unidade}</td>
                            <td className="border border-black px-3 py-2 text-center">{p.quantidade}</td>
                            <td className="border border-black px-3 py-2 text-right">{formatCurrency(p.valor_unitario)}</td>
                            <td className="border border-black px-3 py-2 text-right font-bold">{formatCurrency(p.valor_total)}</td>
                          </tr>
                        ))}
                        {/* Linha de Somatória Total */}
                        <tr className="bg-gray-50 font-black">
                          <td colSpan={5} className="border border-black px-3 py-2 text-right uppercase tracking-wider">Total Geral dos Itens</td>
                          <td className="border border-black px-3 py-2 text-right text-blue-700">
                            {formatCurrency(projects.reduce((acc, curr) => acc + Number(curr.valor_total || 0), 0))}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeTab === 'addendums' && (
                <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-sm font-black text-gray-900 uppercase tracking-widest">Aditivos de Contrato ({addendums.length})</h4>
                    {hasPermission('ADITIVOS_CREATE') && (
                      <button onClick={() => setShowAddAddendum(true)} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase hover:bg-blue-700 transition-all shadow-lg shadow-blue-200">
                        <Plus size={14} /> Novo Aditivo
                      </button>
                    )}
                  </div>
                  
                  <div className="overflow-x-auto bg-white border border-slate-100 rounded-2xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                        <tr>
                          <th className="px-4 py-4">Tipo</th>
                          <th className="px-4 py-4">ID</th>
                          <th className="px-4 py-4">DATA REFERÊNCIA</th>
                          <th className="px-4 py-4">Link</th>
                          <th className="px-4 py-4 text-right">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50 font-bold text-slate-600">
                        {addendums.map(a => (
                          <tr key={a.id} className="hover:bg-slate-50/50 transition-colors group">
                            <td className="px-4 py-4">
                               <span className={`px-2 py-1 rounded-md text-[9px] font-black uppercase tracking-tighter ${
                                 a.tipo_aditivo === 'VIGÊNCIA' ? 'bg-orange-100 text-orange-700' :
                                 a.tipo_aditivo === 'REAJUSTE' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                               }`}>
                                 {a.tipo_aditivo}
                               </span>
                            </td>
                            <td className="px-4 py-4 font-black text-slate-800">{a.referencia}</td>
                            <td className="px-4 py-4 text-slate-400">
                               {a.tipo_aditivo === 'VIGÊNCIA' && a.nova_vigencia ? formatLocalDate(a.nova_vigencia) : 
                                a.tipo_aditivo === 'RESCISÃO' && a.data_rescisao ? formatLocalDate(a.data_rescisao) : 
                                formatLocalDate(a.data_aditivo)}
                            </td>
                            <td className="px-4 py-4">
                               {a.pdf_url ? (
                                 <a href={a.pdf_url} target="_blank" className="text-blue-500 hover:text-blue-700 transition-colors flex items-center gap-1">
                                   <ExternalLink size={14} /> Visualizar
                                 </a>
                               ) : '---'}
                            </td>
                            <td className="px-4 py-4 text-right">
                               <div className="flex items-center justify-end gap-2 transition-opacity">
                                  {hasPermission('ADITIVOS_VIEW') && (
                                    <button 
                                      onClick={() => setSelectedAddendum(a)}
                                      title="Ver Informações"
                                      className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                                    >
                                      <Eye size={16} />
                                    </button>
                                  )}
                                  {hasPermission('ADITIVOS_EDIT') && (
                                    <button 
                                      onClick={() => setAddendumToEdit(a)}
                                      title="Editar Aditivo"
                                      className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all"
                                    >
                                      <Edit size={16} />
                                    </button>
                                  )}
                                  {hasPermission('ADITIVOS_DELETE') && (
                                    <button 
                                      onClick={() => setAddendumToDelete(a)}
                                      title="Excluir Registro"
                                      className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                                    >
                                      <Trash2 size={16} />
                                    </button>
                                  )}
                               </div>
                            </td>
                          </tr>
                        ))}
                        {addendums.length === 0 && (
                          <tr>
                            <td colSpan={5} className="px-4 py-12 text-center text-gray-400 font-medium italic">Nenhum aditivo registrado.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeTab === 'docs' && (
                <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-sm font-black text-gray-900 uppercase tracking-widest">Outros Documentos ({attachments.length})</h4>
                    {hasPermission('ANEXOS_CREATE') && (
                      <button onClick={() => setShowAddAttachment(true)} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase hover:bg-blue-700 transition-all shadow-lg shadow-blue-200">
                        <Plus size={14} /> Novo Documento
                      </button>
                    )}
                  </div>
                  
                  <div className="overflow-x-auto bg-white border border-slate-100 rounded-2xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                        <tr>
                          <th className="px-6 py-4">Nome</th>
                          <th className="px-6 py-4">Link</th>
                          <th className="px-6 py-4">Data de Inclusão</th>
                          <th className="px-6 py-4 text-right">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50 font-bold text-slate-600">
                        {attachments.map(doc => (
                          <tr key={doc.id} className="hover:bg-slate-50/50 transition-colors group">
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3">
                                <div className="p-2 bg-slate-100 rounded-lg text-slate-400"><FileText size={16} /></div>
                                <span className="text-slate-800 font-black uppercase">{doc.nome_documento}</span>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <a href={doc.link_url} target="_blank" className="text-blue-500 hover:text-blue-700 transition-colors flex items-center gap-1">
                                <ExternalLink size={14} /> Visualizar
                              </a>
                            </td>
                            <td className="px-6 py-4 text-slate-400">
                              {formatLocalDate(doc.data_inclusao)}
                            </td>
                            <td className="px-6 py-4 text-right">
                              {hasPermission('ANEXOS_DELETE') && (
                                <button 
                                  onClick={() => setAttachmentToDelete(doc)}
                                  className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                                >
                                  <Trash2 size={16} />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                        {attachments.length === 0 && (
                          <tr>
                            <td colSpan={4} className="px-6 py-12 text-center text-gray-400 font-medium italic">Nenhum documento cadastrado para este contrato.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
