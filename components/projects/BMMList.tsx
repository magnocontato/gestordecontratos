import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { 
  Building2, 
  Search, 
  Plus, 
  Eye, 
  FileText, 
  AlertTriangle,
  Loader2,
  Calendar,
  DollarSign,
  Printer,
  Trash2,
  Send,
  Edit3
} from 'lucide-react';
import { PermissionKey, BMM, Contract, Project } from '../../types';
import { BMMForm } from './BMMForm';
import { BMMNotasFiscais } from './BMMNotasFiscais';
import { Receipt } from 'lucide-react';
import { generateBMMPDF } from '../../src/services/pdfReportService';

interface BMMListProps {
  hasPermission: (key: PermissionKey) => boolean;
  checkPermission: (key: PermissionKey) => boolean;
}

export const BMMList: React.FC<BMMListProps> = ({ hasPermission, checkPermission }) => {
  const [bmms, setBmms] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [activeBmmId, setActiveBmmId] = useState<string | null>(null);
  const [manageNFBmmId, setManageNFBmmId] = useState<string | null>(null);
  const [deletingBmm, setDeletingBmm] = useState<any | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [contracts, setContracts] = useState<any[]>([]);
  const [filterContractId, setFilterContractId] = useState<string>('');
  const [filterCompetencia, setFilterCompetencia] = useState<string>('');
  const [filterGerencia, setFilterGerencia] = useState<string>('');
  const [uniqueCompetencias, setUniqueCompetencias] = useState<string[]>([]);
  const [uniqueGerencias, setUniqueGerencias] = useState<string[]>([]);

  useEffect(() => {
    fetchInitialData();
  }, []);

  useEffect(() => {
    fetchBMMs();
  }, [filterContractId, filterCompetencia, filterGerencia]);

  const fetchInitialData = async () => {
    setLoading(true);
    await fetchContracts();
    
    // Buscar todos os BMMs uma vez para extrair filtros únicos
    const { data } = await supabase
      .from('bmm')
      .select(`
        mes_competencia,
        ano_competencia,
        contracts (
          gerente_montreal:profiles!contracts_gerente_montreal_id_fkey ( nome )
        )
      `);
    
    if (data) {
      const comps = new Set<string>();
      const gers = new Set<string>();
      
      data.forEach((b: any) => {
        const comp = `${b.mes_competencia.toString().padStart(2, '0')}/${b.ano_competencia}`;
        comps.add(comp);
        
        const gerNome = b.contracts?.gerente_montreal?.nome;
        if (gerNome) gers.add(gerNome);
      });
      
      setUniqueCompetencias(Array.from(comps).sort().reverse());
      setUniqueGerencias(Array.from(gers).sort());
    }
    setLoading(false);
  };

  const fetchContracts = async () => {
    const { data } = await supabase
      .from('contracts')
      .select('id, numero_contrato, clients(razao_social)')
      .eq('status', 'Ativo')
      .order('numero_contrato', { ascending: true });
    
    if (data) setContracts(data);
  };

  const fetchBMMs = async () => {
    setLoading(true);
    let query = supabase
      .from('bmm')
      .select(`
        *,
        contracts (
          id,
          numero_contrato,
          objeto,
          email_nf,
          clients ( razao_social ),
          gerente_montreal:profiles!contracts_gerente_montreal_id_fkey ( nome )
        ),
        bmm_itens (
          valor_total_item
        ),
        nota_fiscal (
          numero_nf,
          status
        )
      `)
      .order('ano_competencia', { ascending: false })
      .order('mes_competencia', { ascending: false });

    if (filterContractId) {
      query = query.eq('contract_id', filterContractId);
    }

    if (filterCompetencia) {
      const [m, a] = filterCompetencia.split('/');
      query = query.eq('mes_competencia', parseInt(m)).eq('ano_competencia', parseInt(a));
    }

    if (filterGerencia) {
      // Como gerente_montreal está no contrato, filtramos pela relação
      query = query.eq('contracts.gerente_montreal.nome', filterGerencia);
    }

    const { data, error } = await query;

    if (!error && data) {
      // Filtragem manual para 'gerente_montreal' se necessário (o join do supabase às vezes exige filtro específico no select)
      // Mas o query.eq('contracts.gerente_montreal.nome', ...) deve funcionar se a relação estiver correta.
      // Caso contrário, filtramos no JS se houver muitos dados, mas aqui vamos assumir que o query resolve.
      
      let filteredData = data;
      if (filterGerencia) {
        filteredData = data.filter((b: any) => b.contracts?.gerente_montreal?.nome === filterGerencia);
      }
      
      setBmms(filteredData);
    }
    setLoading(false);
  };

  const calculateTotalBMM = (items: any[]) => {
    if (!items) return 0;
    return items.reduce((acc, curr) => acc + Number(curr.valor_total_item || 0), 0);
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(val);
  };

  const handleDeleteBMM = async () => {
    if (!deletingBmm) return;
    
    setActionLoading(true);
    setDeleteError(null);

    try {
      // 1. Verificação de Status do BMM
      if (deletingBmm.status && deletingBmm.status !== 'EM ABERTO') {
        setDeleteError("O BMM não pode ser excluído porque já foi enviado para Faturamento.");
        setActionLoading(false);
        return;
      }

      // 2. Verificação de Notas Fiscais
      const { data: nfs, error: nfError } = await supabase
        .from('nota_fiscal')
        .select('id')
        .eq('bmm_id', deletingBmm.id);

      if (nfError) throw nfError;

      if (nfs && nfs.length > 0) {
        setDeleteError("Não é possível excluir este BMM pois existem Notas Fiscais cadastradas. Exclua as Notas Fiscais primeiro.");
        setActionLoading(false);
        return;
      }

      // 3. Excluir Itens do BMM (cascata pode lidar com isso, mas vamos garantir)
      const { error: itemsError } = await supabase
        .from('bmm_itens')
        .delete()
        .eq('bmm_id', deletingBmm.id);
      
      if (itemsError) throw itemsError;

      // 4. Excluir BMM
      const { error: deleteError } = await supabase
        .from('bmm')
        .delete()
        .eq('id', deletingBmm.id);

      if (deleteError) throw deleteError;

      setDeletingBmm(null);
      fetchBMMs();
    } catch (err: any) {
      setDeleteError(err.message || "Erro ao excluir BMM.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleStatusChange = async (bmmId: string, newStatus: string) => {
    // REGRA: Confirmar Envio de NF
    if (newStatus === 'NF ENVIADA') {
      const bmm = bmms.find(b => b.id === bmmId);
      const hasActiveNF = bmm?.nota_fiscal && bmm.nota_fiscal.some((nf: any) => nf.status === 'Ativa');
      
      if (!hasActiveNF) {
        alert("O BMM não pode trocar de Status para 'NF ENVIADA' porque ainda não possui Nota Fiscal cadastrada com status 'Ativa'.");
        return;
      }
    }

    // REGRA: Confirmar Pagamento
    if (newStatus === 'NF PAGA') {
      const bmm = bmms.find(b => b.id === bmmId);
      const hasPaidNF = bmm?.nota_fiscal && bmm.nota_fiscal.some((nf: any) => nf.status === 'PAGA');
      
      if (!hasPaidNF) {
        alert("O BMM não pode trocar de Status para 'NF PAGA' porque ainda não possui Nota Fiscal com status 'PAGA'.");
        return;
      }
    }

    setActionLoading(true);
    try {
      const { error } = await supabase
        .from('bmm')
        .update({ status: newStatus })
        .eq('id', bmmId);

      if (error) throw error;

      // REGRA: Disparar Alerta "SOLICITA NOTA"
      if (newStatus === 'EM FATURAMENTO') {
        try {
          const pdfDataUri = await generateBMMPDF(bmmId, 'datauri');
          await fetch('/api/notifications/send-bmm-alert', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              bmmId,
              alertType: 'SOLICITA NOTA',
              pdfBase64: pdfDataUri
            })
          });
        } catch (err) {
          console.error('Erro ao enviar notificação de faturamento (SOLICITA NOTA):', err);
        }
      }

      // REGRA: Disparar Alerta "ENVIA NOTA"
      if (newStatus === 'NF ENVIADA') {
        const bmm = bmms.find(b => b.id === bmmId);
        try {
          await fetch('/api/notifications/send-bmm-alert', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              bmmId,
              alertType: 'ENVIA NOTA',
              recipientEmail: bmm?.contracts?.email_nf
            })
          });
        } catch (err) {
          console.error('Erro ao enviar notificação de faturamento (ENVIA NOTA):', err);
        }
      }

      // REGRA: Disparar Alerta "NOTA PAGA"
      if (newStatus === 'NF PAGA') {
        try {
          await fetch('/api/notifications/send-bmm-alert', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              bmmId,
              alertType: 'NOTA PAGA'
            })
          });
        } catch (err) {
          console.error('Erro ao enviar notificação de faturamento (NOTA PAGA):', err);
        }
      }

      fetchBMMs();
    } catch (err: any) {
      alert("Erro ao atualizar status do BMM: " + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  if (manageNFBmmId) {
    return (
      <BMMNotasFiscais 
        bmmId={manageNFBmmId} 
        onBack={() => { setManageNFBmmId(null); fetchBMMs(); }} 
      />
    );
  }

  if (showForm || activeBmmId) {
    return (
      <BMMForm 
        bmmId={activeBmmId} 
        onBack={() => { setShowForm(false); setActiveBmmId(null); fetchBMMs(); }} 
        initialContractId={filterContractId}
      />
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Modal de Exclusão */}
      {deletingBmm && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in transition-all">
          <div className="bg-white rounded-[2.5rem] shadow-2xl p-8 max-w-md w-full animate-in zoom-in text-center border border-white/20">
            <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 ${deleteError ? 'bg-amber-50 text-amber-500 ring-4 ring-amber-50' : 'bg-red-50 text-red-500 ring-4 ring-red-50'}`}>
              {deleteError ? <AlertTriangle size={40} /> : <Trash2 size={40} />}
            </div>
            
            <h3 className="text-2xl font-black text-gray-900 mb-2">
              {deleteError ? 'Ação Bloqueada' : 'Confirmar Exclusão'}
            </h3>
            
            <p className="text-sm text-gray-500 font-medium mb-8 leading-relaxed px-4">
              {deleteError ? (
                deleteError
              ) : (
                <>Deseja realmente excluir o <span className="font-bold text-red-600">BMM-{deletingBmm.ano_competencia}{deletingBmm.mes_competencia.toString().padStart(2, '0')}-{deletingBmm.numero_sequencial.toString().padStart(3, '0')}</span>? Esta operação removerá todos os itens de medição e não poderá ser desfeita.</>
              )}
            </p>

            <div className="flex gap-4">
              {deleteError ? (
                <button 
                  onClick={() => {
                    setDeletingBmm(null);
                    setDeleteError(null);
                  }} 
                  className="flex-1 py-4 bg-slate-900 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-slate-800 transition-all active:scale-95"
                >
                  Entendido
                </button>
              ) : (
                <>
                  <button 
                    onClick={() => setDeletingBmm(null)} 
                    className="flex-1 py-4 bg-slate-100 text-slate-500 rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-slate-200 transition-all active:scale-95"
                    disabled={actionLoading}
                  >
                    Cancelar
                  </button>
                  <button 
                    onClick={handleDeleteBMM} 
                    className="flex-1 py-4 bg-red-600 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-xl shadow-red-200 hover:bg-red-700 transition-all active:scale-95 flex items-center justify-center gap-2"
                    disabled={actionLoading}
                  >
                    {actionLoading ? <Loader2 className="animate-spin" size={16} /> : 'Excluir Agora'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-gray-900 tracking-tight flex items-center gap-3">
            <Building2 className="text-blue-600" size={28} /> GERÊNCIA BMMs
          </h2>
          <p className="text-gray-500 font-medium">Gestão de Boletins de Medição Mensal e Notas Fiscais</p>
        </div>
        <button 
          onClick={() => {
            if (checkPermission('PROJETOS_CREATE')) setShowForm(true);
          }} 
          className="px-6 py-3 bg-blue-600 text-white rounded-2xl flex items-center gap-2 text-xs font-black uppercase shadow-lg shadow-blue-100 hover:bg-blue-700 transition-all active:scale-95"
        >
          <Plus size={16} /> Novo BMM
        </button>
      </div>

      <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 grid grid-cols-1 md:grid-cols-3 gap-6 items-end">
        <div className="space-y-2">
          <label className="text-xs font-black text-gray-400 uppercase tracking-widest pl-1">Filtrar por Contrato</label>
          <select
            value={filterContractId}
            onChange={(e) => setFilterContractId(e.target.value)}
            className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800 text-sm"
          >
            <option value="">Selecione o Contrato</option>
            {contracts.map(c => (
              <option key={c.id} value={c.id}>
                {c.numero_contrato} - {c.clients?.razao_social}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-black text-gray-400 uppercase tracking-widest pl-1">Competência</label>
          <select
            value={filterCompetencia}
            onChange={(e) => setFilterCompetencia(e.target.value)}
            className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800 text-sm"
          >
            <option value="">Selecione a Competência</option>
            {uniqueCompetencias.map(comp => (
              <option key={comp} value={comp}>{comp}</option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-black text-gray-400 uppercase tracking-widest pl-1">Gerência</label>
          <select
            value={filterGerencia}
            onChange={(e) => setFilterGerencia(e.target.value)}
            className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800 text-sm"
          >
            <option value="">Selecione a Gerência</option>
            {uniqueGerencias.map(ger => (
              <option key={ger} value={ger}>{ger}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-12">
        {actionLoading && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in transition-all">
            <div className="bg-white rounded-[2.5rem] shadow-2xl p-10 flex flex-col items-center justify-center gap-6 border border-white/20 animate-in zoom-in">
              <div className="relative">
                <div className="w-20 h-20 rounded-full border-4 border-blue-50 border-t-blue-600 animate-spin" />
                <Loader2 size={32} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-blue-600 animate-pulse" />
              </div>
              <div className="text-center">
                <h3 className="text-lg font-black text-gray-900 uppercase tracking-tight">Processando Operação</h3>
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.2em] mt-1 italic">Enviando Notificação de Faturamento...</p>
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-[2.5rem] p-20 flex flex-col items-center justify-center text-gray-400 gap-4 border border-gray-100">
            <Loader2 className="animate-spin text-blue-600" size={32} />
            <span className="font-bold uppercase text-[10px] tracking-widest">Sincronizando BMMs...</span>
          </div>
        ) : (!filterContractId && !filterCompetencia && !filterGerencia) ? (
          <div className="bg-white rounded-[2.5rem] p-20 text-center flex flex-col items-center gap-4 border border-gray-100 mt-2">
            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center text-slate-300">
              <Search size={32} />
            </div>
            <p className="text-gray-400 font-medium italic">Selecione pelo menos um Filtro acima para visualizar os Boletins.</p>
          </div>
        ) : Object.keys(bmms.reduce((acc: any, bmm: any) => {
            const cId = bmm.contract_id;
            if (!acc[cId]) acc[cId] = [];
            acc[cId].push(bmm);
            return acc;
          }, {})).length === 0 ? (
          <div className="bg-white rounded-[2.5rem] p-20 text-center flex flex-col items-center gap-4 border border-gray-100 mt-2">
            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center text-slate-300">
              <FileText size={32} />
            </div>
            <p className="text-gray-400 font-medium italic">Nenhum BMM localizado com os filtros aplicados.</p>
          </div>
        ) : (
          Object.entries(bmms.reduce((acc: any, bmm: any) => {
            const cId = bmm.contract_id;
            if (!acc[cId]) acc[cId] = { contract: bmm.contracts, items: [] };
            acc[cId].items.push(bmm);
            return acc;
          }, {})).map(([contractId, group]: [string, any]) => (
            <div key={contractId} className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 overflow-hidden animate-in slide-in-from-bottom-4 duration-500">
              <div className="bg-slate-50 border-b border-gray-100 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-blue-600 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-blue-100 shrink-0">
                    <FileText size={20} />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-gray-900 tracking-tight leading-tight">
                      CONTRATO: {group.contract?.numero_contrato}
                    </h3>
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">
                      {group.contract?.clients?.razao_social}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-6 text-right">
                  <div className="space-y-1">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Gerente Responsável</p>
                    <p className="text-xs font-black text-blue-600 uppercase italic">
                      {group.contract?.gerente_montreal?.nome || 'Não definido'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-gray-50/30 text-[10px] font-black text-gray-400 uppercase tracking-widest">
                    <tr>
                      <th className="px-6 py-6 w-[15%]">Identificador</th>
                      <th className="px-6 py-6 w-[12%] text-center">Status BMM</th>
                      <th className="px-6 py-6 w-[12%] text-center">Competência</th>
                      <th className="px-6 py-6 w-[12%] text-center">Vencimento NF</th>
                      <th className="px-6 py-6 w-[24%]">Notas Fiscais</th>
                      <th className="px-6 py-6 w-[15%]">Valor do BMM</th>
                      <th className="px-6 py-6 w-[10%] text-center">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 font-medium text-gray-700">
                    {group.items.map((b: any) => {
                      const bmmStrId = `BMM-${b.ano_competencia}${b.mes_competencia.toString().padStart(2, '0')}-${b.numero_sequencial.toString().padStart(3, '0')}`;
                      
                      const getStatusColor = (status?: string) => {
                        switch (status) {
                          case 'EM FATURAMENTO': return 'bg-amber-100 text-amber-700 border-amber-200';
                          case 'NF ENVIADA': return 'bg-indigo-100 text-indigo-700 border-indigo-200';
                          case 'NF PAGA': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
                          default: return 'bg-slate-100 text-slate-700 border-slate-200';
                        }
                      };

                      return (
                        <tr key={b.id} className="hover:bg-blue-50/20 transition-colors">
                          <td className="px-6 py-5 font-black text-blue-900 border-l-4 border-transparent hover:border-blue-500">
                            {bmmStrId}
                          </td>
                          <td className="px-6 py-5 text-center">
                            <select
                              value={b.status || 'EM ABERTO'}
                              onChange={(e) => {
                                if (checkPermission('FATURAMENTO_STATUS_CHANGE')) {
                                  handleStatusChange(b.id, e.target.value);
                                }
                              }}
                              disabled={actionLoading || !hasPermission('FATURAMENTO_STATUS_CHANGE')}
                              className={`px-3 py-1.5 text-[10px] font-black uppercase rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 transition-all cursor-pointer appearance-none text-center ${getStatusColor(b.status)}`}
                            >
                              <option value="EM ABERTO">EM ABERTO</option>
                              <option value="EM FATURAMENTO">EM FATURAMENTO</option>
                              <option value="NF ENVIADA">NF ENVIADA</option>
                              <option value="NF PAGA">NF PAGA</option>
                            </select>
                          </td>
                          <td className="px-6 py-5 whitespace-nowrap text-center">
                            <div className="flex items-center justify-center gap-2 text-slate-600 font-bold uppercase text-xs">
                              <Calendar size={14} className="text-slate-400" />
                              {b.mes_competencia.toString().padStart(2, '0')}/{b.ano_competencia}
                            </div>
                          </td>
                          <td className="px-6 py-5 whitespace-nowrap text-center">
                            <div className="flex items-center justify-center gap-2 text-slate-600 font-bold uppercase text-xs">
                              <Calendar size={14} className="text-blue-400" />
                              {b.data_vencimento_nf ? new Date(b.data_vencimento_nf + 'T00:00:00').toLocaleDateString('pt-BR') : '---'}
                            </div>
                          </td>
                          <td className="px-6 py-5">
                            <div className="flex gap-2 flex-wrap">
                              {b.nota_fiscal && b.nota_fiscal.length > 0 ? (
                                b.nota_fiscal.map((nf: any) => (
                                  <span key={nf.id + nf.numero_nf} className={`px-2 py-1 text-[10px] font-black uppercase rounded-md border ${
                                    nf.status === 'Cancelada' ? 'bg-red-50 text-red-600 border-red-100' : 
                                    nf.status === 'PAGA' ? 'bg-blue-50 text-blue-600 border-blue-100' :
                                    'bg-emerald-50 text-emerald-600 border-emerald-100'
                                  }`}>
                                    NF {nf.numero_nf}
                                  </span>
                                ))
                              ) : (
                                <span className="text-gray-400 text-xs italic">Nenhuma</span>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-5 font-black text-emerald-700">
                            {formatCurrency(calculateTotalBMM(b.bmm_itens))}
                          </td>
                          <td className="px-6 py-5 text-center flex gap-1 justify-center">
                            <button
                              onClick={() => {
                                if (checkPermission('FATURAMENTO_STATUS_CHANGE') || checkPermission('PROJETOS_EDIT')) {
                                  handleStatusChange(b.id, 'EM FATURAMENTO');
                                }
                              }}
                              disabled={actionLoading || b.status !== 'EM ABERTO' || (!hasPermission('FATURAMENTO_STATUS_CHANGE') && !hasPermission('PROJETOS_EDIT'))}
                              title="Enviar para Faturamento"
                              className={`p-2 rounded-xl transition-all inline-flex ${
                                b.status === 'EM ABERTO' && (hasPermission('FATURAMENTO_STATUS_CHANGE') || hasPermission('PROJETOS_EDIT'))
                                  ? 'text-amber-600 hover:bg-white border border-transparent hover:border-amber-100' 
                                  : 'text-gray-200 cursor-not-allowed opacity-50 border border-transparent'
                              }`}
                            >
                              <Send size={18} />
                            </button>
                            <button 
                              onClick={() => {
                                if (checkPermission('FATURAMENTO_NF_MANAGE')) setManageNFBmmId(b.id);
                              }}
                              title="Gerenciar Notas Fiscais"
                              className={`p-2 rounded-xl transition-all inline-flex ${
                                hasPermission('FATURAMENTO_NF_MANAGE')
                                ? 'hover:bg-white hover:text-emerald-600 border border-transparent hover:border-emerald-100 text-gray-400'
                                : 'text-gray-200 cursor-not-allowed opacity-50'
                              }`}
                              disabled={!hasPermission('FATURAMENTO_NF_MANAGE')}
                            >
                              <Receipt size={18} />
                            </button>
                            <button 
                              onClick={() => {
                                if (checkPermission('PROJETOS_EDIT')) setActiveBmmId(b.id);
                              }}
                              disabled={actionLoading || (b.status !== 'EM ABERTO' && !hasPermission('FATURAMENTO_STATUS_CHANGE'))}
                              title="Editar/Visualizar BMM"
                              className={`p-2 rounded-xl transition-all inline-flex ${
                                (b.status === 'EM ABERTO' || hasPermission('FATURAMENTO_STATUS_CHANGE'))
                                  ? 'text-gray-400 hover:bg-white hover:text-blue-600 border border-transparent hover:border-gray-100' 
                                  : 'text-gray-200 cursor-not-allowed opacity-50 border border-transparent'
                              }`}
                            >
                              <Edit3 size={18} />
                            </button>
                            <button 
                              onClick={() => generateBMMPDF(b.id)}
                              title="Imprimir BMM"
                              className="p-2 hover:bg-white hover:text-orange-600 border border-transparent hover:border-orange-100 rounded-xl transition-all inline-flex text-gray-400"
                            >
                              <Printer size={18} />
                            </button>
                            <button 
                              onClick={() => {
                                if (checkPermission('PROJETOS_DELETE')) {
                                  setDeletingBmm(b);
                                  setDeleteError(null);
                                }
                              }}
                              title="Excluir BMM"
                              disabled={!hasPermission('PROJETOS_DELETE')}
                              className={`p-2 rounded-xl transition-all inline-flex ${
                                hasPermission('PROJETOS_DELETE')
                                ? 'hover:bg-white hover:text-red-600 border border-transparent hover:border-red-100 text-gray-400'
                                : 'text-gray-200 cursor-not-allowed opacity-50'
                              }`}
                            >
                              <Trash2 size={18} />
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

            </div>
          ))
        )}
      </div>
    </div>
  );
};
