
import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { 
  Search, 
  Plus, 
  Eye,
  Edit3,
  Trash2,
  AlertTriangle,
  Loader2,
  X,
  Info
} from 'lucide-react';
import { Contract, PermissionKey } from '../../types';
import { formatLocalDate } from '../../src/utils/dateUtils';

interface ContractListProps {
  onAddClick: () => void;
  onViewContract: (id: string) => void;
  onEditContract: (id: string) => void;
  filterClientId?: string | null;
  onClearFilter?: () => void;
  hasPermission: (key: PermissionKey) => boolean;
  checkPermission: (key: PermissionKey) => boolean;
}

export const ContractList: React.FC<ContractListProps> = ({ 
  onAddClick, 
  onViewContract, 
  onEditContract,
  filterClientId,
  onClearFilter,
  hasPermission,
  checkPermission
}) => {
  const [contracts, setContracts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  
  const [contractToDelete, setContractToDelete] = useState<any | null>(null);

  useEffect(() => {
    fetchContracts();
  }, [filterClientId]);

  const fetchContracts = async () => {
    setLoading(true);
    // Busca ampliada para incluir itens, aditivos, anexos e BMMs para cálculos
    let query = supabase
      .from('contracts')
      .select('*, clients(*), projects(id, valor_total), addendums(id, valor_aditivo, tipo_aditivo, nova_vigencia, data_rescisao, data_aditivo, created_at), attachments(id), bmm(id, bmm_itens(valor_total_item))');
    
    if (filterClientId) {
      query = query.eq('client_id', filterClientId);
    }

    const { data, error } = await query.order('created_at', { ascending: false });
    
    if (!error) {
      setContracts(data || []);
    }
    setLoading(false);
  };

  const executeDelete = async () => {
    if (!contractToDelete) return;
    if (!checkPermission('CONTRATOS_DELETE')) return;
    setDeleting(true);
    try {
      // 1. Exclusão dos Itens do Contrato (Projects) - Exclusão física conforme requisito
      const { error: projectsError } = await supabase
        .from('projects')
        .delete()
        .eq('contract_id', contractToDelete.id);
      
      if (projectsError) throw projectsError;

      // 2. Exclusão do Contrato - Exclusão física
      const { error: contractError } = await supabase
        .from('contracts')
        .delete()
        .eq('id', contractToDelete.id);
      
      if (contractError) throw contractError;

      setContractToDelete(null);
      fetchContracts();
    } catch (e: any) {
      alert("Erro ao realizar a exclusão física: " + e.message);
    } finally {
      setDeleting(false);
    }
  };

  // Funções de Cálculo Dinâmico
  const getContractEndDate = (c: any) => {
    const rescisaoAditivo = c.addendums?.find((a: any) => a.tipo_aditivo === 'RESCISÃO');
    if (rescisaoAditivo?.data_rescisao) return rescisaoAditivo.data_rescisao;

    const vigenciaAddendums = (c.addendums || [])
      .filter((a: any) => a.tipo_aditivo === 'VIGÊNCIA' && a.nova_vigencia)
      .sort((a: any, b: any) => new Date(b.created_at || b.data_aditivo).getTime() - new Date(a.created_at || a.data_aditivo).getTime());
    
    return vigenciaAddendums.length > 0 ? vigenciaAddendums[0].nova_vigencia : c.data_fim;
  };

  const getContractStatus = (c: any) => {
    const hasRescisao = c.addendums?.some((a: any) => a.tipo_aditivo === 'RESCISÃO');
    if (hasRescisao) return 'Rescindido';

    const endDateStr = getContractEndDate(c);
    if (!endDateStr) return c.status;

    const realEndDate = new Date(endDateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Se a data atual for maior que a data fim, o contrato está inativo
    if (today > realEndDate) {
      return 'Inativo';
    }

    return c.status;
  };

  const getUpdatedValue = (c: any) => {
    return c.projects?.reduce((acc: number, p: any) => acc + Number(p.valor_total || 0), 0) || 0;
  };

  const getSaldo = (c: any) => {
    const updatedValue = getUpdatedValue(c);
    const measuredValue = (c.bmm || []).reduce((acc: number, b: any) => {
      const bmmTotal = (b.bmm_itens || []).reduce((sum: number, item: any) => sum + Number(item.valor_total_item || 0), 0) || 0;
      return acc + bmmTotal;
    }, 0) || 0;
    return updatedValue - measuredValue;
  };

  const getDaysRemaining = (c: any) => {
    const endDateStr = getContractEndDate(c);
    if (!endDateStr) return null;

    const realEndDate = new Date(endDateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.ceil((realEndDate.getTime() - today.getTime()) / (1000 * 3600 * 24));
  };

  const filteredContracts = contracts.filter(c => 
    c.numero_contrato.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.objeto.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (c.clients as any)?.razao_social.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(val);
  };

  const hasDependencies = (c: any) => {
    const addendumsCount = c.addendums?.length || 0;
    const attachmentsCount = c.attachments?.length || 0;
    return {
      has: addendumsCount > 0 || attachmentsCount > 0,
      addendums: addendumsCount,
      attachments: attachmentsCount
    };
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Modal de Exclusão com Verificação de Segurança */}
      {contractToDelete && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-[2.5rem] shadow-2xl border border-gray-100 p-8 max-w-md w-full animate-in zoom-in text-center">
            {hasDependencies(contractToDelete).has ? (
              <>
                <div className="w-16 h-16 bg-amber-50 text-amber-500 rounded-full flex items-center justify-center mx-auto mb-4">
                  <AlertTriangle size={32} />
                </div>
                <h3 className="text-xl font-black text-gray-900 mb-2">Exclusão Bloqueada</h3>
                <div className="text-sm text-gray-500 font-medium space-y-3 mb-8">
                  <p>O contrato <span className="font-bold text-gray-900">{contractToDelete.numero_contrato}</span> possui vínculos ativos:</p>
                  <div className="bg-slate-50 p-4 rounded-2xl flex flex-col gap-2">
                    {hasDependencies(contractToDelete).addendums > 0 && (
                      <span className="flex items-center gap-2 text-amber-700 font-bold text-[10px] uppercase">
                        <div className="w-2 h-2 rounded-full bg-amber-500" /> {hasDependencies(contractToDelete).addendums} Aditivo(s) detectado(s)
                      </span>
                    )}
                    {hasDependencies(contractToDelete).attachments > 0 && (
                      <span className="flex items-center gap-2 text-amber-700 font-bold text-[10px] uppercase">
                        <div className="w-2 h-2 rounded-full bg-amber-500" /> {hasDependencies(contractToDelete).attachments} Anexo(s) detectado(s)
                      </span>
                    )}
                  </div>
                  <p className="text-xs italic bg-blue-50 text-blue-600 p-3 rounded-xl flex items-start gap-2 text-left">
                    <Info size={14} className="shrink-0 mt-0.5" />
                    A exclusão só é permitida após a manutenção para exclusão manual dos aditivos e anexos ligados a este contrato.
                  </p>
                </div>
                <button 
                  onClick={() => setContractToDelete(null)}
                  className="w-full py-4 bg-slate-900 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-xl shadow-slate-200"
                >
                  Entendido
                </button>
              </>
            ) : (
              <>
                <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Trash2 size={32} />
                </div>
                <h3 className="text-xl font-black text-gray-900 mb-2">Confirmar Exclusão Física?</h3>
                <p className="text-sm text-gray-500 font-medium mb-8">
                  Esta ação removerá permanentemente o contrato <span className="font-bold text-red-600">{contractToDelete.numero_contrato}</span> e todos os seus <span className="font-bold">{contractToDelete.projects?.length || 0} itens vinculados</span>.
                </p>
                <div className="flex gap-4">
                  <button 
                    disabled={deleting}
                    onClick={() => setContractToDelete(null)}
                    className="flex-1 py-4 bg-slate-100 rounded-2xl font-black text-[10px] uppercase tracking-widest text-slate-500 hover:bg-slate-200 transition-all"
                  >
                    Cancelar
                  </button>
                  <button 
                    disabled={deleting}
                    onClick={executeDelete}
                    className="flex-1 py-4 bg-red-600 rounded-2xl font-black text-[10px] uppercase tracking-widest text-white shadow-xl shadow-red-100 hover:bg-red-700 transition-all flex items-center justify-center gap-2"
                  >
                    {deleting ? <Loader2 className="animate-spin" size={16} /> : 'Excluir Agora'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
          <input 
            type="text" 
            placeholder="Pesquisar por contrato, cliente ou objeto..." 
            className="w-full pl-10 pr-4 py-3 bg-white border border-gray-100 rounded-2xl outline-none focus:ring-2 focus:ring-blue-500 shadow-sm transition-all"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        {hasPermission('CONTRATOS_CREATE') && (
          <button onClick={onAddClick} className="px-6 py-3 bg-blue-600 text-white rounded-2xl flex items-center gap-2 text-xs font-black uppercase shadow-lg shadow-blue-100 hover:bg-blue-700 transition-all active:scale-95">
            <Plus size={16} /> Novo Contrato
          </button>
        )}
      </div>

      <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="p-20 flex flex-col items-center justify-center text-gray-400 gap-4">
            <Loader2 className="animate-spin text-blue-600" size={32} />
            <span className="font-bold uppercase text-[10px] tracking-widest">Sincronizando Base de Contratos...</span>
          </div>
        ) : filteredContracts.length === 0 ? (
          <div className="p-20 text-center flex flex-col items-center gap-4">
            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center text-slate-300">
              <Search size={32} />
            </div>
            <p className="text-gray-400 font-medium italic">Nenhum contrato localizado para os critérios informados.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-gray-50/50 text-[10px] font-black text-gray-400 uppercase tracking-widest">
                <tr>
                  <th className="px-6 py-6">Nº Contrato</th>
                  <th className="px-6 py-6">Cliente</th>
                  <th className="px-6 py-6">Valor Atualizado</th>
                  <th className="px-6 py-6">Saldo</th>
                  <th className="px-6 py-6 font-black text-gray-400">Data Fim</th>
                  <th className="px-6 py-6">Status</th>
                  <th className="px-6 py-6 text-right">Gestão de Registro</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 font-medium text-gray-700">
                {filteredContracts.map((c) => {
                    const status = getContractStatus(c);
                    const val = getUpdatedValue(c);
                    const daysRemaining = getDaysRemaining(c);
                    const isExpiringSoon = daysRemaining !== null && daysRemaining <= 30 && daysRemaining > 0 && status === 'Ativo';

                    return (
                      <tr key={c.id} className={`hover:bg-blue-50/20 transition-colors group ${isExpiringSoon ? 'bg-amber-50/30' : ''}`}>
                        <td className="px-6 py-5 font-black text-gray-900">
                          <div className="flex items-center gap-2">
                            {c.numero_contrato}
                            {isExpiringSoon && (
                              <span title={`Vence em ${daysRemaining} dias`}>
                                <AlertTriangle size={14} className="text-amber-500 animate-pulse" />
                              </span>
                            )}
                          </div>
                        </td>
                      <td className="px-6 py-5">
                        <div className="flex flex-col">
                          <span className="font-black text-gray-800 line-clamp-1">{(c.clients as any)?.razao_social}</span>
                          <div className="flex flex-wrap gap-1 mt-0.5">
                            {[
                              { key: 'natureza_fabrica_software', label: 'Fábrica de Software' },
                              { key: 'natureza_infraestrutura', label: 'Infraestrutura' },
                              { key: 'natureza_ged', label: 'GED' },
                              { key: 'natureza_abis', label: 'ABIs' }
                            ].filter(n => c[n.key]).map((n, idx, arr) => (
                              <span key={n.key} className="text-[9px] text-blue-500 font-black uppercase tracking-tighter">
                                {n.label}{idx < arr.length - 1 ? ' •' : ''}
                              </span>
                            ))}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-5 font-black text-gray-900">{formatCurrency(val)}</td>
                      <td className="px-6 py-5 font-black text-blue-700">{formatCurrency(getSaldo(c))}</td>
                      <td className={`px-6 py-5 font-black ${isExpiringSoon ? 'text-red-600' : 'text-gray-900'}`}>
                        {formatLocalDate(getContractEndDate(c))}
                      </td>
                      <td className="px-6 py-5">
                        <span className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest ${
                          status === 'Ativo' ? 'bg-emerald-100 text-emerald-700' : 
                          status === 'Rescindido' ? 'bg-red-100 text-red-700' : 
                          status === 'Inativo' ? 'bg-amber-100 text-amber-700' :
                          'bg-gray-100 text-gray-700'
                        }`}>
                          {status}
                        </span>
                      </td>
                      <td className="px-6 py-5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {hasPermission('CONTRATOS_VIEW') && (
                            <button 
                              onClick={() => onViewContract(c.id)} 
                              title="Visualizar Detalhes"
                              className="p-2.5 hover:bg-white hover:text-blue-600 rounded-xl text-gray-400 transition-all border border-transparent hover:border-gray-100"
                            >
                              <Eye size={18} />
                            </button>
                          )}
                          {hasPermission('CONTRATOS_EDIT') && (
                            <button 
                              onClick={() => onEditContract(c.id)} 
                              title="Editar Contrato"
                              className="p-2.5 hover:bg-white hover:text-emerald-600 rounded-xl text-gray-400 transition-all border border-transparent hover:border-gray-100"
                            >
                              <Edit3 size={18} />
                            </button>
                          )}
                          {hasPermission('CONTRATOS_DELETE') && (
                            <button 
                              onClick={() => setContractToDelete(c)} 
                              title="Excluir Registro"
                              className="p-2.5 hover:bg-white hover:text-red-600 rounded-xl text-gray-400 transition-all border border-transparent hover:border-gray-100"
                            >
                              <Trash2 size={18} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      
      <div className="flex items-center justify-between px-4 text-[10px] font-black uppercase text-gray-400 tracking-[0.2em]">
        <span>Total de {filteredContracts.length} contratos</span>
        <div className="flex items-center gap-8">
          <span className="text-gray-600">
            Total Valor Atualizado: <span className="text-[#0014D0] text-[12px]">{formatCurrency(filteredContracts.reduce((acc, c) => acc + getUpdatedValue(c), 0))}</span>
          </span>
          <span className="text-gray-600">
            Total Saldo: <span className="text-emerald-600 text-[12px]">{formatCurrency(filteredContracts.reduce((acc, c) => acc + getSaldo(c), 0))}</span>
          </span>
        </div>
      </div>
    </div>
  );
};
