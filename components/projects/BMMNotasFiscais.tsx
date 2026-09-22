import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { 
  ChevronLeft, 
  Plus, 
  Trash2, 
  Loader2, 
  Receipt,
  FileText,
  AlertTriangle,
  Link as LinkIcon,
  Edit2,
  ExternalLink,
  DollarSign,
  CheckCircle,
  X
} from 'lucide-react';
import { Profile } from '../../types';

interface BMMNotasFiscaisProps {
  bmmId: string;
  onBack: () => void;
}

export const BMMNotasFiscais: React.FC<BMMNotasFiscaisProps> = ({ bmmId, onBack }) => {
  const [loading, setLoading] = useState(true);
  const [bmmCode, setBmmCode] = useState('');
  const [bmmStatus, setBmmStatus] = useState<string | null>(null);
  const [notasFiscais, setNotasFiscais] = useState<any[]>([]);
  const [userProfile, setUserProfile] = useState<Profile | null>(null);
  
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  const [numeroNF, setNumeroNF] = useState('');
  const [dataEmissao, setDataEmissao] = useState('');
  const [dataVencimento, setDataVencimento] = useState('');
  const [statusNF, setStatusNF] = useState<'Ativa' | 'Cancelada' | 'PAGA'>('Ativa');
  const [linkNF, setLinkNF] = useState('');
  const [dataPagamento, setDataPagamento] = useState('');
  const [valorPago, setValorPago] = useState('');

  // States para Modal de Pagamento
  const [showPayModal, setShowPayModal] = useState(false);
  const [payingNF, setPayingNF] = useState<any>(null);
  const [confirmNFNumber, setConfirmNFNumber] = useState('');
  const [dataPagamentoModal, setDataPagamentoModal] = useState('');
  const [valorPagoModal, setValorPagoModal] = useState('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Helper para máscara monetária
  const formatCurrency = (value: string) => {
    const digits = value.replace(/\D/g, '');
    const amount = parseInt(digits || '0') / 100;
    return new Intl.NumberFormat('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
  };

  const parseCurrency = (value: string) => {
    if (!value) return 0;
    const cleanValue = value.replace(/\./g, '').replace(',', '.');
    return parseFloat(cleanValue) || 0;
  };

  // States para Modal de Exclusão
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingNF, setDeletingNF] = useState<any>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [blockReason, setBlockReason] = useState<string | null>(null);

  useEffect(() => {
    fetchDados();
  }, [bmmId]);

  const fetchDados = async () => {
    setLoading(true);
    
    // Buscar perfil do usuário logado
    const { data: { session }, error: authError } = await supabase.auth.getSession();
    if (authError) {
      console.warn("Session recovery error in component:", authError.message);
    }
    
    if (session) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();
      if (profile) setUserProfile(profile);
    }

    // Buscar infos do BMM
    const { data: bmmData } = await supabase
      .from('bmm')
      .select('mes_competencia, ano_competencia, numero_sequencial, status')
      .eq('id', bmmId)
      .single();
      
    if (bmmData) {
      setBmmCode(`BMM-${bmmData.ano_competencia}${bmmData.mes_competencia.toString().padStart(2, '0')}-${bmmData.numero_sequencial.toString().padStart(3, '0')}`);
      setBmmStatus(bmmData.status);
    }

    // Buscar Notas
    const { data: nfsData } = await supabase
      .from('nota_fiscal')
      .select('*')
      .eq('bmm_id', bmmId)
      .order('created_at', { ascending: false });
      
    if (nfsData) {
      setNotasFiscais(nfsData);
    }
    
    setLoading(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!numeroNF || !dataEmissao || !dataVencimento || !linkNF) {
      alert("Preencha todos os campos obrigatórios");
      return;
    }

    // Validação de Status PAGA
    if (statusNF === 'PAGA' && (!dataPagamento || !valorPago)) {
      alert("Para salvar uma nota com status PAGA, os campos 'Data de Pagamento' e 'Valor Pago' são obrigatórios.");
      return;
    }

    // Regra: PAGA só pode ser editada por SISTEMA
    if (editingId) {
      const original = notasFiscais.find(n => n.id === editingId);
      if (original?.status === 'PAGA' && userProfile?.role?.toLowerCase() !== 'sistema') {
        alert("Uma nota com status PAGA só pode ser alterada por usuários com perfil SISTEMA.");
        return;
      }
    }
    
    setSaving(true);
    
    const payload = {
      bmm_id: bmmId,
      numero_nf: numeroNF,
      data_emissao: dataEmissao,
      data_vencimento: dataVencimento,
      status: statusNF,
      link_nf: linkNF,
      data_pagamento: dataPagamento || null,
      valor_pago: valorPago ? parseCurrency(valorPago) : null
    };

    let error;
    if (editingId) {
      const { error: updateError } = await supabase
        .from('nota_fiscal')
        .update(payload)
        .eq('id', editingId);
      error = updateError;
    } else {
      const { error: insertError } = await supabase
        .from('nota_fiscal')
        .insert([payload]);
      error = insertError;
    }
      
    if (error) {
      alert("Erro ao salvar Nota Fiscal: " + error.message);
    } else {
      resetForm();
      fetchDados();
    }
    setSaving(false);
  };

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setNumeroNF('');
    setDataEmissao('');
    setDataVencimento('');
    setStatusNF('Ativa');
    setLinkNF('');
    setDataPagamento('');
    setValorPago('');
  };

  const handleEdit = (nf: any) => {
    // Regra: PAGA só pode ser editada por SISTEMA
    if (nf.status === 'PAGA' && userProfile?.role?.toLowerCase() !== 'sistema') {
      alert("Uma nota com status PAGA só pode ser alterada por usuários com perfil SISTEMA.");
      return;
    }
    setEditingId(nf.id);
    setNumeroNF(nf.numero_nf);
    setDataEmissao(nf.data_emissao);
    setDataVencimento(nf.data_vencimento);
    setStatusNF(nf.status as any);
    setLinkNF(nf.link_nf || '');
    setDataPagamento(nf.data_pagamento || '');
    setValorPago(nf.valor_pago ? formatCurrency(nf.valor_pago.toString().replace('.', '')) : '');
    setShowForm(true);
  };

  const handleDelete = (nf: any) => {
    // 1. Regra: BMM Status "NF PAGA"
    if (bmmStatus === 'NF PAGA') {
      setBlockReason("A Nota Fiscal não pode ser excluída porque o BMM já está com status 'NF PAGA'.");
      setShowDeleteModal(true);
      return;
    }

    // 2. Regra: NF Status "PAGA"
    if (nf.status === 'PAGA') {
      setBlockReason("A Nota Fiscal não pode ser excluída porque já está marcada como 'PAGA'.");
      setShowDeleteModal(true);
      return;
    }

    // Regra legado: PAGA só pode ser excluída por SISTEMA (mantendo se necessário ou substituindo pela nova)
    if (nf.status === 'PAGA' && userProfile?.role?.toLowerCase() !== 'sistema') {
      setBlockReason("Uma nota com status PAGA só pode ser excluída por usuários com perfil SISTEMA.");
      setShowDeleteModal(true);
      return;
    }

    setBlockReason(null);
    setDeletingNF(nf);
    setShowDeleteModal(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingNF) return;
    
    setIsDeleting(true);
    try {
      const { error } = await supabase
        .from('nota_fiscal')
        .delete()
        .eq('id', deletingNF.id);

      if (error) {
        alert("Erro ao excluir: " + error.message);
      } else {
        setShowDeleteModal(false);
        setDeletingNF(null);
        fetchDados();
      }
    } catch (err: any) {
      alert("Erro fatal ao excluir: " + err.message);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleOpenPayModal = (nf: any) => {
    setPayingNF(nf);
    setConfirmNFNumber('');
    setDataPagamentoModal('');
    setValorPagoModal('');
    setShowPayModal(true);
  };

  const handleConfirmPay = async () => {
    const userInput = confirmNFNumber.trim().toUpperCase();
    const actualNF = payingNF.numero_nf.trim().toUpperCase();

    if (userInput !== actualNF) {
      alert("O número digitado não corresponde ao número da Nota Fiscal.");
      return;
    }

    if (!dataPagamentoModal || !valorPagoModal) {
      alert("A Data de Pagamento e o Valor Pago são obrigatórios.");
      return;
    }

    setIsUpdatingStatus(true);
    try {
      const { error } = await supabase
        .from('nota_fiscal')
        .update({ 
          status: 'PAGA',
          data_pagamento: dataPagamentoModal,
          valor_pago: parseCurrency(valorPagoModal)
        })
        .eq('id', payingNF.id);

      if (error) {
        alert("Erro ao processar pagamento: " + error.message);
      } else {
        setShowPayModal(false);
        setConfirmNFNumber('');
        fetchDados();
      }
    } catch (err: any) {
      alert("Erro fatal ao processar pagamento: " + err.message);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  if (loading) return <div className="p-20 text-center"><Loader2 className="animate-spin text-blue-600 mx-auto" size={32} /></div>;

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-5xl mx-auto pb-20">
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-2 text-gray-500 hover:text-blue-600 transition-colors font-bold text-sm">
          < ChevronLeft size={20} /> Voltar para o BMM
        </button>
        <h2 className="text-xl font-black text-gray-900 tracking-tight flex items-center gap-2 uppercase">
          <Receipt className="text-blue-600" />
          Notas Fiscais - {bmmCode}
        </h2>
      </div>

      <div className="bg-white rounded-[2.5rem] p-8 shadow-xl border border-gray-100">
        <div className="flex justify-between items-center mb-6">
          <h3 className="font-black text-gray-800 text-lg">Registro de Notas Fiscais</h3>
          {!showForm && (
            <button 
              onClick={() => { resetForm(); setShowForm(true); }}
              className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-black uppercase shadow-lg shadow-blue-100 hover:bg-blue-700 transition-all flex items-center gap-2"
            >
              <Plus size={14} /> Nova Nota
            </button>
          )}
        </div>

        {showForm && (
          <form onSubmit={handleSave} className="bg-slate-50 p-6 rounded-2xl border border-slate-200 mb-8 space-y-4 animate-in fade-in zoom-in duration-300">
            <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-4">
              {editingId ? 'Editar Nota Fiscal' : 'Adicionar Nota Fiscal'}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-gray-500 uppercase">Nº da NF *</label>
                <input 
                  type="text" 
                  value={numeroNF}
                  onChange={e => setNumeroNF(e.target.value)}
                  className="w-full p-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 text-sm font-bold"
                  placeholder="EX: 12345"
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-gray-500 uppercase">Emissão *</label>
                <input 
                  type="date" 
                  value={dataEmissao}
                  onChange={e => setDataEmissao(e.target.value)}
                  className="w-full p-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 text-sm font-bold"
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-gray-500 uppercase">Vencimento *</label>
                <input 
                  type="date" 
                  value={dataVencimento}
                  onChange={e => setDataVencimento(e.target.value)}
                  className="w-full p-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 text-sm font-bold"
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-gray-500 uppercase">Status</label>
                <select
                  value={statusNF}
                  onChange={e => setStatusNF(e.target.value as any)}
                  className="w-full p-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 text-sm font-bold"
                >
                  <option value="Ativa">Ativa</option>
                  <option value="Cancelada">Cancelada</option>
                  <option value="PAGA">PAGA</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-gray-500 uppercase">Link da Nota *</label>
                <div className="relative">
                  <LinkIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input 
                    type="url" 
                    value={linkNF}
                    onChange={e => setLinkNF(e.target.value)}
                    className="w-full pl-9 pr-3 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 text-sm font-bold text-blue-600"
                  placeholder="https://"
                  required
                />
                </div>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-gray-500 uppercase">Data de Pagamento</label>
                <input 
                  type="date" 
                  value={dataPagamento}
                  onChange={e => setDataPagamento(e.target.value)}
                  disabled={userProfile?.role?.toLowerCase() !== 'sistema'}
                  className={`w-full p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 text-sm font-bold ${
                    userProfile?.role?.toLowerCase() === 'sistema' ? 'bg-white' : 'bg-gray-50 cursor-not-allowed text-gray-400'
                  }`}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-gray-500 uppercase">Valor Pago (R$)</label>
                <div className="relative">
                  <DollarSign size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input 
                    type="text" 
                    value={valorPago}
                    onChange={e => setValorPago(formatCurrency(e.target.value))}
                    disabled={userProfile?.role?.toLowerCase() !== 'sistema'}
                    className={`w-full pl-9 pr-3 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 text-sm font-bold ${
                      userProfile?.role?.toLowerCase() === 'sistema' ? 'bg-white' : 'bg-gray-50 cursor-not-allowed text-gray-400'
                    }`}
                    placeholder="0,00"
                  />
                </div>
              </div>
            </div>
            
            <div className="flex justify-end gap-3 pt-2">
              <button 
                type="button" 
                onClick={resetForm}
                className="px-4 py-2 text-slate-500 font-bold hover:bg-slate-200 rounded-xl transition-all"
              >
                Cancelar
              </button>
              <button 
                type="submit" 
                disabled={saving}
                className="px-6 py-2 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 transition-all flex items-center gap-2"
              >
                {saving ? <Loader2 size={16} className="animate-spin" /> : null}
                Salvar NF
              </button>
            </div>
          </form>
        )}

        {notasFiscais.length === 0 ? (
          <div className="text-center py-10 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
            <FileText size={32} className="mx-auto text-slate-300 mb-3" />
            <p className="text-slate-500 font-medium">Nenhuma nota fiscal vinculada a este BMM.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                <tr>
                  <th className="px-4 py-4 rounded-tl-xl">Número NF</th>
                  <th className="px-4 py-4">Data Emissão</th>
                  <th className="px-4 py-4">Data Vencimento</th>
                  <th className="px-4 py-4 text-center">Data Pagamento</th>
                  <th className="px-4 py-4 text-right">Valor Pago</th>
                  <th className="px-4 py-4">Status</th>
                  <th className="px-4 py-4">Link Anexo</th>
                  <th className="px-4 py-4 text-right rounded-tr-xl">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {notasFiscais.map(nf => (
                  <tr key={nf.id} className="hover:bg-slate-50/50">
                    <td className="px-4 py-4 font-black text-slate-700">{nf.numero_nf}</td>
                    <td className="px-4 py-4 text-sm font-medium text-slate-600">
                      {new Date(nf.data_emissao).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}
                    </td>
                    <td className="px-4 py-4 text-sm font-medium text-slate-600">
                      {new Date(nf.data_vencimento).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}
                    </td>
                    <td className="px-4 py-4 text-sm font-medium text-slate-600 text-center">
                      {nf.data_pagamento ? new Date(nf.data_pagamento).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '-'}
                    </td>
                    <td className="px-4 py-4 text-sm font-black text-slate-700 text-right">
                      {nf.valor_pago ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(nf.valor_pago) : '-'}
                    </td>
                    <td className="px-4 py-4">
                      <span className={`px-2 py-1 text-[10px] font-black uppercase rounded-md border ${
                        nf.status === 'Cancelada' ? 'bg-red-50 text-red-600 border-red-100' : 
                        nf.status === 'PAGA' ? 'bg-blue-50 text-blue-600 border-blue-100' :
                        'bg-emerald-50 text-emerald-600 border-emerald-100'}`}>
                        {nf.status}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      {nf.link_nf ? (
                        <a 
                          href={nf.link_nf} 
                          target="_blank" 
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2 py-1 bg-blue-50 text-blue-600 rounded-lg text-xs font-bold hover:bg-blue-100 transition-colors"
                          title="Abrir Anexo da Nota"
                        >
                          <ExternalLink size={14} /> Ver NF
                        </a>
                      ) : (
                        <span className="text-xs text-gray-400 italic">Sem anexo</span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-right flex gap-1 justify-end">
                      {nf.status !== 'PAGA' && (
                        <button 
                          onClick={() => handleOpenPayModal(nf)}
                          className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all"
                          title="Marcar como Paga"
                        >
                          <DollarSign size={16} />
                        </button>
                      )}
                      <button 
                        onClick={() => handleEdit(nf)}
                        disabled={userProfile?.role?.toLowerCase() !== 'sistema' && nf.status === 'PAGA'}
                        className={`p-2 rounded-lg transition-all ${
                          userProfile?.role?.toLowerCase() === 'sistema' || nf.status !== 'PAGA'
                            ? 'text-slate-400 hover:text-blue-600 hover:bg-blue-50'
                            : 'text-gray-200 cursor-not-allowed opacity-50'
                        }`}
                        title={userProfile?.role?.toLowerCase() !== 'sistema' && nf.status === 'PAGA' ? "Notas pagas só podem ser editadas pelo perfil Sistema" : "Editar Nota"}
                      >
                        <Edit2 size={16} />
                      </button>
                      <button 
                        onClick={() => handleDelete(nf)}
                        disabled={userProfile?.role?.toLowerCase() !== 'sistema'}
                        className={`p-2 rounded-lg transition-all ${
                          userProfile?.role?.toLowerCase() === 'sistema'
                            ? 'text-slate-400 hover:text-red-600 hover:bg-red-50'
                            : 'text-gray-200 cursor-not-allowed opacity-50'
                        }`}
                        title={userProfile?.role?.toLowerCase() === 'sistema' ? "Excluir Nota" : "Apenas perfil Sistema pode excluir notas"}
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Confirmação de Pagamento */}
      {showPayModal && payingNF && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[150] flex items-center justify-center p-4">
          <div className="bg-white rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex flex-col items-center text-center gap-4">
              <div className="w-20 h-20 bg-emerald-50 rounded-full flex items-center justify-center text-emerald-500">
                <DollarSign size={40} />
              </div>
              <h3 className="text-xl font-black text-gray-900 uppercase tracking-tight">Confirmar Pagamento</h3>
              <p className="text-gray-500 font-medium italic">
                Para confirmar a alteração do status para <span className="font-bold text-emerald-600">PAGA</span>, por favor digite o número da Nota Fiscal (<span className="font-bold text-slate-700">{payingNF.numero_nf}</span>) abaixo:
              </p>
              
              <div className="w-full mt-2 space-y-4">
                <div className="space-y-1 text-left">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Confirmar Nº da NF</label>
                  <input 
                    type="text" 
                    value={confirmNFNumber}
                    onChange={e => setConfirmNFNumber(e.target.value.toUpperCase())}
                    className="w-full p-3 bg-slate-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500 text-center font-black text-sm tracking-widest text-slate-700"
                    placeholder="Nº DA NF"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1 text-left">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Data Pagamento *</label>
                    <input 
                      type="date" 
                      value={dataPagamentoModal}
                      onChange={e => setDataPagamentoModal(e.target.value)}
                      className="w-full p-3 bg-slate-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500 text-sm font-bold"
                      required
                    />
                  </div>
                  <div className="space-y-1 text-left">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Valor Pago (R$) *</label>
                    <input 
                      type="text" 
                      value={valorPagoModal}
                      onChange={e => setValorPagoModal(formatCurrency(e.target.value))}
                      className="w-full p-3 bg-slate-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500 text-sm font-bold"
                      placeholder="0,00"
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="w-full grid grid-cols-2 gap-3 mt-6">
                <button
                  onClick={() => setShowPayModal(false)}
                  className="py-4 bg-slate-100 text-slate-500 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-slate-200 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleConfirmPay}
                  disabled={isUpdatingStatus || confirmNFNumber.trim().toUpperCase() !== payingNF.numero_nf.trim().toUpperCase() || !dataPagamentoModal || !valorPagoModal}
                  className="py-4 bg-emerald-600 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-emerald-700 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-emerald-200"
                >
                  {isUpdatingStatus ? <Loader2 size={16} className="animate-spin mx-auto" /> : 'Confirmar Paga'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Exclusão / Bloqueio */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[160] flex items-center justify-center p-4">
          <div className="bg-white rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex flex-col items-center text-center gap-4">
              <div className={`w-20 h-20 rounded-full flex items-center justify-center ${blockReason ? 'bg-amber-50 text-amber-500' : 'bg-red-50 text-red-500'}`}>
                {blockReason ? <AlertTriangle size={40} /> : <Trash2 size={40} />}
              </div>
              
              <h3 className="text-xl font-black text-gray-900 uppercase tracking-tight">
                {blockReason ? 'Ação Bloqueada' : 'Excluir Nota Fiscal'}
              </h3>
              
              <p className="text-gray-500 font-medium leading-relaxed">
                {blockReason ? (
                  blockReason
                ) : (
                  <>Tem certeza que deseja excluir permanentemente a Nota Fiscal <span className="font-bold text-red-600">Nº {deletingNF?.numero_nf}</span>? Esta ação não pode ser desfeita.</>
                )}
              </p>
              
              <div className="w-full grid gap-3 mt-4">
                {blockReason ? (
                  <button
                    onClick={() => {
                      setShowDeleteModal(false);
                      setBlockReason(null);
                    }}
                    className="py-4 bg-slate-900 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-slate-800 transition-all active:scale-95"
                  >
                    Entendido
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-3 w-full">
                    <button
                      onClick={() => setShowDeleteModal(false)}
                      className="py-4 bg-slate-100 text-slate-500 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-slate-200 transition-all active:scale-95"
                      disabled={isDeleting}
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={handleConfirmDelete}
                      disabled={isDeleting}
                      className="py-4 bg-red-600 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-xl shadow-red-200 hover:bg-red-700 transition-all active:scale-95 flex items-center justify-center gap-2"
                    >
                      {isDeleting ? <Loader2 size={16} className="animate-spin" /> : 'Sim, Excluir'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

