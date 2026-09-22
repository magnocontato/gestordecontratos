import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { 
  Building2, 
  FileText, 
  Loader2,
  Calendar,
  Printer,
  Send,
  MailCheck,
  AlertTriangle,
  HandCoins
} from 'lucide-react';
import { PermissionKey } from '../../types';
import { BMMNotasFiscais } from './BMMNotasFiscais';
import { Receipt } from 'lucide-react';
import { generateBMMPDF } from '../../src/services/pdfReportService';

interface BMMInvoicingProps {
  hasPermission: (key: PermissionKey) => boolean;
  checkPermission: (key: PermissionKey) => boolean;
}

export const BMMInvoicing: React.FC<BMMInvoicingProps> = ({ hasPermission, checkPermission }) => {
  const [bmms, setBmms] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [manageNFBmmId, setManageNFBmmId] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    fetchBMMs();
  }, []);

  const fetchBMMs = async () => {
    setLoading(true);
    const { data, error } = await supabase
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
      .in('status', ['EM FATURAMENTO', 'NF ENVIADA', 'NF PAGA'])
      .order('ano_competencia', { ascending: false })
      .order('mes_competencia', { ascending: false });

    if (!error && data) {
      setBmms(data);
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

  const handleStatusChange = async (bmmId: string, newStatus: string) => {
    // REGRA: Confirmar Envio de NF
    if (newStatus === 'NF ENVIADA') {
      const bmm = bmms.find(b => b.id === bmmId);
      const hasActiveNF = bmm?.nota_fiscal && bmm.nota_fiscal.some((nf: any) => nf.status === 'Ativa');
      
      if (!hasActiveNF) {
        setValidationError("O BMM não pode trocar de Status para 'NF ENVIADA' porque ainda não possui Nota Fiscal cadastrada com status 'Ativa'.");
        return;
      }
    }

    // REGRA: Confirmar Pagamento
    if (newStatus === 'NF PAGA') {
      const bmm = bmms.find(b => b.id === bmmId);
      const hasPaidNF = bmm?.nota_fiscal && bmm.nota_fiscal.some((nf: any) => nf.status === 'PAGA');
      
      if (!hasPaidNF) {
        setValidationError("O BMM não pode trocar de Status para 'NF PAGA' porque ainda não possui Nota Fiscal com status 'PAGA'.");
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

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {validationError && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in transition-all">
          <div className="bg-white rounded-[2.5rem] shadow-2xl p-8 max-w-md w-full animate-in zoom-in text-center border border-white/20">
            <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 bg-amber-50 text-amber-500 ring-4 ring-amber-50">
              <AlertTriangle size={40} />
            </div>
            
            <h3 className="text-2xl font-black text-gray-900 mb-2">Ação Bloqueada</h3>
            
            <p className="text-sm text-gray-500 font-medium mb-8 leading-relaxed px-4">
              {validationError}
            </p>

            <div className="flex gap-4">
              <button 
                onClick={() => setValidationError(null)} 
                className="flex-1 py-4 bg-slate-900 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-slate-800 transition-all active:scale-95"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-gray-900 tracking-tight flex items-center gap-3">
            <Building2 className="text-blue-600" size={28} /> FATURAMENTO
          </h2>
          <p className="text-[#2c3637] font-medium">Gestão de BMMs em Faturamento</p>
        </div>
      </div>

      {/* Informativo de Regras de Faturamento */}
      <div className="bg-indigo-50 border border-indigo-100 p-6 rounded-[2rem] flex items-start gap-4 shadow-sm animate-in slide-in-from-top-4 duration-700">
        <div className="w-10 h-10 bg-indigo-600 text-white rounded-xl flex items-center justify-center shrink-0 shadow-lg shadow-indigo-100">
          <FileText size={20} />
        </div>
        <div className="space-y-1">
          <h4 className="text-sm font-black text-indigo-900 uppercase tracking-tight">Regras de Ação: Confirmar Envio de NF</h4>
          <p className="text-indigo-800/80 text-xs font-medium leading-relaxed">
            Esta ação altera o status do BMM para <span className="font-bold text-indigo-700">"NF ENVIADA"</span>. 
            Para ser habilitada, o sistema valida se o BMM possui pelo menos uma Nota Fiscal cadastrada com o status <span className="font-bold text-indigo-700">"Ativa"</span>.
            Após a confirmação, o sistema dispara automaticamente a notificação por e-mail para o destinatário configurado no contrato.
          </p>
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
            <span className="font-bold uppercase text-[10px] tracking-widest">Sincronizando Faturamento...</span>
          </div>
        ) : bmms.length === 0 ? (
          <div className="bg-white rounded-[2.5rem] p-20 text-center flex flex-col items-center gap-4 border border-gray-100 mt-2">
            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center text-slate-300">
              <FileText size={32} />
            </div>
            <p className="text-gray-400 font-medium italic">Nenhum BMM em estágio de faturamento localizado.</p>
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
                      <th className="px-6 py-6 w-[15%] text-center">Status BMM</th>
                      <th className="px-6 py-6 w-[15%] text-center">Competência</th>
                      <th className="px-6 py-6 w-[25%]">Notas Fiscais</th>
                      <th className="px-6 py-6 w-[20%]">Valor do BMM</th>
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
                                if (checkPermission('FATURAMENTO_STATUS_CHANGE')) {
                                  handleStatusChange(b.id, 'EM FATURAMENTO');
                                }
                              }}
                              disabled={actionLoading || b.status !== 'EM ABERTO' || !hasPermission('FATURAMENTO_STATUS_CHANGE')}
                              title="Enviar para Faturamento"
                              className={`p-2 rounded-xl transition-all inline-flex ${
                                b.status === 'EM ABERTO' && hasPermission('FATURAMENTO_STATUS_CHANGE')
                                  ? 'text-amber-600 hover:bg-white border border-transparent hover:border-amber-100' 
                                  : 'text-gray-200 cursor-not-allowed opacity-50 border border-transparent'
                              }`}
                            >
                              <Send size={18} />
                            </button>
                            <button
                              onClick={() => {
                                if (checkPermission('FATURAMENTO_STATUS_CHANGE')) {
                                  handleStatusChange(b.id, 'NF ENVIADA');
                                }
                              }}
                              disabled={
                                actionLoading || 
                                b.status !== 'EM FATURAMENTO' || 
                                !hasPermission('FATURAMENTO_STATUS_CHANGE') ||
                                !(b.nota_fiscal && b.nota_fiscal.some((nf: any) => nf.status === 'Ativa'))
                              }
                              title={
                                !(b.nota_fiscal && b.nota_fiscal.some((nf: any) => nf.status === 'Ativa'))
                                  ? "Necessário Nota Fiscal com status Ativa para confirmar envio"
                                  : "Confirmar Envio de NF: Altera status para 'NF ENVIADA' e notifica cliente"
                              }
                              className={`p-2 rounded-xl transition-all inline-flex ${
                                b.status === 'EM FATURAMENTO' && 
                                hasPermission('FATURAMENTO_STATUS_CHANGE') &&
                                (b.nota_fiscal && b.nota_fiscal.some((nf: any) => nf.status === 'Ativa'))
                                  ? 'text-indigo-600 hover:bg-white border border-transparent hover:border-indigo-100' 
                                  : 'text-gray-200 cursor-not-allowed opacity-50 border border-transparent'
                              }`}
                            >
                              <MailCheck size={18} />
                            </button>
                            <button
                              onClick={() => {
                                if (checkPermission('FATURAMENTO_STATUS_CHANGE')) {
                                  handleStatusChange(b.id, 'NF PAGA');
                                }
                              }}
                              disabled={
                                actionLoading || 
                                (b.status !== 'NF ENVIADA' && b.status !== 'EM FATURAMENTO') || 
                                !hasPermission('FATURAMENTO_STATUS_CHANGE') ||
                                !(b.nota_fiscal && b.nota_fiscal.some((nf: any) => nf.status === 'PAGA'))
                              }
                              title={
                                !(b.nota_fiscal && b.nota_fiscal.some((nf: any) => nf.status === 'PAGA'))
                                  ? "Necessário Nota Fiscal com status PAGA para confirmar pagamento"
                                  : "Confirmar Pagamento: Altera status para 'NF PAGA'"
                              }
                              className={`p-2 rounded-xl transition-all inline-flex ${
                                (b.status === 'NF ENVIADA' || b.status === 'EM FATURAMENTO') && 
                                hasPermission('FATURAMENTO_STATUS_CHANGE') &&
                                (b.nota_fiscal && b.nota_fiscal.some((nf: any) => nf.status === 'PAGA'))
                                  ? 'text-emerald-600 hover:bg-white border border-transparent hover:border-emerald-100' 
                                  : 'text-gray-200 cursor-not-allowed opacity-50 border border-transparent'
                              }`}
                            >
                              <HandCoins size={18} />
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
                              onClick={() => generateBMMPDF(b.id)}
                              title="Imprimir BMM"
                              className="p-2 hover:bg-white hover:text-orange-600 border border-transparent hover:border-orange-100 rounded-xl transition-all inline-flex text-gray-400"
                            >
                              <Printer size={18} />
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
