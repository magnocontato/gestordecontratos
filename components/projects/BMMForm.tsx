import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { 
  ChevronLeft, 
  Save, 
  Loader2, 
  AlertTriangle,
  FileText,
  DollarSign,
  CheckCircle
} from 'lucide-react';
import { Contract, Project } from '../../types';

interface BMMFormProps {
  bmmId: string | null;
  onBack: () => void;
  initialContractId?: string;
}

export const BMMForm: React.FC<BMMFormProps> = ({ bmmId, onBack, initialContractId }) => {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showHybridWarning, setShowHybridWarning] = useState(false);
  const [showZeroItemsWarning, setShowZeroItemsWarning] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  
  const [contracts, setContracts] = useState<any[]>([]);
  const [selectedContractId, setSelectedContractId] = useState('');
  
  const [mes, setMes] = useState<number>(new Date().getMonth() + 1);
  const [ano, setAno] = useState<number>(new Date().getFullYear());
  
  const [items, setItems] = useState<any[]>([]);
  const [medicoesAnteriores, setMedicoesAnteriores] = useState<Record<string, number>>({});
  
  const [formItems, setFormItems] = useState<Record<string, { quantidade: number, valorUnitario: number }>>({});
  const [dataVencimentoNf, setDataVencimentoNf] = useState('');
  const [ordemServico, setOrdemServico] = useState('');
  const [contractTaxes, setContractTaxes] = useState<Record<string, number>>({});
  
  useEffect(() => {
    loadInitialData();
  }, [bmmId]);

  const loadInitialData = async () => {
    setLoading(true);
    
    // Contratos para select
    const { data: ctData } = await supabase
      .from('contracts')
      .select('id, numero_contrato, irpj, csll, pis_pasep, cofins, ipi, icms, issqn, inss, clients(razao_social)')
      .order('created_at', { ascending: false });
      
    if (ctData) setContracts(ctData);

    if (bmmId) {
      // Editar
      const { data: bmmData } = await supabase
        .from('bmm')
        .select('*, bmm_itens(*)')
        .eq('id', bmmId)
        .single();
        
      if (bmmData) {
        setSelectedContractId(bmmData.contract_id);
        setMes(bmmData.mes_competencia);
        setAno(bmmData.ano_competencia);
        setDataVencimentoNf(bmmData.data_vencimento_nf || '');
        setOrdemServico(bmmData.ordem_servico || '');
        
        await loadContractItems(bmmData.contract_id, ctData || undefined);
        
        // carregar formItems com data vinda
        const loadedFormItems: any = {};
        bmmData.bmm_itens.forEach((it: any) => {
          loadedFormItems[it.projetos_id] = {
            quantidade: Number(it.quantidade_medida),
            valorUnitario: Number(it.valor_unitario)
          };
        });
        setFormItems(loadedFormItems);
      }
    } else if (initialContractId) {
      // Novo BMM, já com contrato pré-selecionado do filtro
      setSelectedContractId(initialContractId);
      await loadContractItems(initialContractId, ctData || undefined);
    }
    
    setLoading(false);
  };

  const loadContractItems = async (contractId: string, contractList?: any[]) => {
    if (!contractId) {
      setItems([]);
      return;
    }

    const { data: projData } = await supabase
      .from('projects')
      .select('*')
      .eq('contract_id', contractId)
      .order('item_numero', { ascending: true });
      
    if (projData) {
      setItems(projData);

      // Store contract tax rates
      const listToUse = contractList || contracts;
      const contract = listToUse.find((c: any) => c.id === contractId);
      if (contract) {
        setContractTaxes({
          irpj: Number(contract.irpj || 0),
          csll: Number(contract.csll || 0),
          pis_pasep: Number(contract.pis_pasep || 0),
          cofins: Number(contract.cofins || 0),
          ipi: Number(contract.ipi || 0),
          icms: Number(contract.icms || 0),
          issqn: Number(contract.issqn || 0),
          inss: Number(contract.inss || 0)
        });
      }
      
      // Load consumed historic for each item to enforce lock
      // Query all bmm_itens that belong to bmms of this contract (excluding current if editing)
      let query = supabase.from('bmm_itens').select('projetos_id, quantidade_medida, bmm!inner(contract_id, id)').eq('bmm.contract_id', contractId);
      
      if (bmmId) {
        query = query.neq('bmm.id', bmmId);
      }
      
      const { data: histData } = await query;
      
      const historico: Record<string, number> = {};
      projData.forEach(p => historico[p.id] = 0);
      
      if (histData) {
        histData.forEach((h: any) => {
          historico[h.projetos_id] += Number(h.quantidade_medida);
        });
      }
      setMedicoesAnteriores(historico);
      
      // Init formItems se for criação
      if (!bmmId) {
        const initForms: any = {};
        projData.forEach(p => {
          initForms[p.id] = { quantidade: 0, valorUnitario: p.valor_unitario };
        });
        setFormItems(initForms);
      }
    }
  };

  const currentTotal = React.useMemo(() => {
    return Object.values(formItems).reduce((acc, curr) => acc + ((curr?.quantidade || 0) * (curr?.valorUnitario || 0)), 0);
  }, [formItems]);

  const calculatedTaxes = React.useMemo(() => {
    const taxes: Record<string, number> = {};
    Object.entries(contractTaxes).forEach(([key, rate]) => {
      if (rate > 0) {
        taxes[key] = (currentTotal * rate) / 100;
      }
    });
    return taxes;
  }, [currentTotal, contractTaxes]);

  const handleContractChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setSelectedContractId(val);
    await loadContractItems(val);
  };

  const updateItemQty = (id: string, val: string) => {
    const numeric = parseFloat(val);
    setFormItems(prev => ({
      ...prev,
      [id]: {
        ...prev[id],
        quantidade: isNaN(numeric) ? 0 : numeric
      }
    }));
  };

  const formatMoney = (val: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(val);

  const handleSave = async () => {
    // Verificar se é BMM Híbrido (Mês 99)
    const isHybridMonth = mes === 99;

    if (isHybridMonth && !bmmId) {
      // Regra: Só pode ser o primeiro BMM do contrato (99/9999)
      const { count, error: countErr } = await supabase
        .from('bmm')
        .select('*', { count: 'exact', head: true })
        .eq('contract_id', selectedContractId);

      if (countErr) {
        alert("Erro ao validar BMM híbrido: " + countErr.message);
        return;
      }

      if (count && count > 0) {
        setShowHybridWarning(true);
        return;
      }
    }

    // Regra: Não pode haver mais de um BMM com mês da competência "99" por contrato
    if (isHybridMonth) {
      const { data: existingHybrid, error: hybridErr } = await supabase
        .from('bmm')
        .select('id')
        .eq('contract_id', selectedContractId)
        .eq('mes_competencia', 99);

      if (hybridErr) {
        alert("Erro ao verificar duplicidade de mês 99: " + hybridErr.message);
        return;
      }

      const otherHybrid = existingHybrid?.find(h => h.id !== bmmId);
      if (otherHybrid) {
        alert("Já existe um BMM com o mês de competência 99 cadastrado para este contrato!");
        return;
      }
    }

    setSaving(true);
    try {
      // Validação de Integridade/Trava
      const itemsToSave = Object.keys(formItems).filter(item_id => formItems[item_id].quantidade > 0);
      
      if (itemsToSave.length === 0) {
        setShowZeroItemsWarning(true);
        setSaving(false);
        return;
      }
      
      for (const p_id of itemsToSave) {
        const itemInfo = items.find(x => x.id === p_id);
        const q_nova = formItems[p_id].quantidade;
        const q_hist = medicoesAnteriores[p_id] || 0;
        
        if (q_nova + q_hist > itemInfo.quantidade) {
          alert(`TRAVA DE LIMITE: O item ${itemInfo.item_numero} ultrapassa o quantitativo limite do contrato. Saldo Disponível: ${itemInfo.quantidade - q_hist}`);
          setSaving(false);
          return;
        }
      }

      let generatedBmmId = bmmId;

      if (!generatedBmmId) {
        // Gerar numero sequencial
        const { data: bData } = await supabase.from('bmm').select('numero_sequencial').eq('contract_id', selectedContractId).order('numero_sequencial', { ascending: false }).limit(1);
        const newSeq = (bData && bData.length > 0) ? bData[0].numero_sequencial + 1 : 1;

        const { data: nBmm, error: nErr } = await supabase
          .from('bmm')
          .insert([{
            contract_id: selectedContractId,
            mes_competencia: mes,
            ano_competencia: ano,
            numero_sequencial: newSeq,
            status: 'EM ABERTO',
            data_vencimento_nf: dataVencimentoNf || null,
            ordem_servico: ordemServico.trim() || null,
            ...calculatedTaxes
          }])
          .select()
          .single();
          
        if (nErr) throw nErr;
        generatedBmmId = nBmm.id;
      } else {
        const { error: updErr } = await supabase
          .from('bmm')
          .update({ 
            mes_competencia: mes, 
            ano_competencia: ano,
            data_vencimento_nf: dataVencimentoNf || null,
            ordem_servico: ordemServico.trim() || null,
            irpj: calculatedTaxes.irpj || 0,
            csll: calculatedTaxes.csll || 0,
            pis_pasep: calculatedTaxes.pis_pasep || 0,
            cofins: calculatedTaxes.cofins || 0,
            ipi: calculatedTaxes.ipi || 0,
            icms: calculatedTaxes.icms || 0,
            issqn: calculatedTaxes.issqn || 0,
            inss: calculatedTaxes.inss || 0
          })
          .eq('id', generatedBmmId);
        if (updErr) throw updErr;
        
        // Remove old items to recreate
        await supabase.from('bmm_itens').delete().eq('bmm_id', generatedBmmId);
      }

      // Insert Items
      const insertData = itemsToSave.map(p_id => {
        const q = formItems[p_id]?.quantidade || 0;
        const v = formItems[p_id]?.valorUnitario || items.find(i => i.id === p_id)?.valor_unitario || 0;
        return {
          bmm_id: generatedBmmId,
          projetos_id: p_id,
          quantidade_medida: q,
          valor_unitario: v,
          valor_total_item: q * v
        };
      });

      const { error: itemErr } = await supabase.from('bmm_itens').insert(insertData);
      if (itemErr) throw itemErr;

      setShowSuccessModal(true);
    } catch (e: any) {
      alert("Erro ao salvar BMM: " + e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-20 text-center"><Loader2 className="animate-spin text-blue-600 mx-auto" size={32} /></div>;

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-5xl mx-auto pb-20">
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-2 text-gray-500 hover:text-blue-600 transition-colors font-bold text-sm">
          <ChevronLeft size={20} /> Voltar para Lista
        </button>
        <h2 className="text-xl font-black text-gray-900 tracking-tight flex items-center gap-2 uppercase">
          {bmmId ? 'Editar Boletim de Medição' : 'Novo Boletim de Medição'}
        </h2>
      </div>

      <div className="bg-white rounded-[2.5rem] p-8 shadow-xl border border-gray-100">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div className="space-y-2">
            <label className="text-xs font-black text-gray-400 uppercase tracking-widest">Contrato Destino</label>
            <select
              value={selectedContractId}
              onChange={handleContractChange}
              disabled={!!bmmId}
              className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800 disabled:opacity-50 appearance-none"
            >
              <option value="">-- Selecione um Contrato --</option>
              {contracts.map(c => (
                <option key={c.id} value={c.id}>{c.numero_contrato} - {c.clients?.razao_social}</option>
              ))}
            </select>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-black text-gray-400 uppercase tracking-widest">Mês</label>
              <select
                value={mes}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setMes(val);
                  if (val === 99) setAno(9999);
                }}
                className="w-full p-4 bg-white border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500 font-bold"
              >
                {Array.from({ length: 12 }).map((_, i) => <option key={i+1} value={i+1}>{(i+1).toString().padStart(2, '0')}</option>)}
                <option value={99}>99 (Híbrido)</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-black text-gray-400 uppercase tracking-widest">Ano</label>
              <input
                type="number"
                value={ano}
                disabled={mes === 99}
                onChange={(e) => setAno(Number(e.target.value))}
                className="w-full p-4 bg-white border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500 font-bold disabled:bg-slate-50 disabled:text-gray-400"
              />
            </div>
          </div>
        </div>

        {selectedContractId && items.length > 0 && (
          <div className="space-y-4">
            <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest flex items-center gap-2 mb-4 bg-slate-50 p-3 rounded-xl border border-slate-100">
              <FileText size={14} className="text-blue-500" /> Itens do Contrato para Medição
            </h3>
            
            <div className="space-y-3">
              {items.map(item => {
                const consumed = medicoesAnteriores[item.id] || 0;
                const remaining = item.quantidade - consumed;
                const currentQty = formItems[item.id]?.quantidade || 0;
                const limitExceeded = currentQty > remaining;

                return (
                  <div key={item.id} className={`p-4 rounded-2xl border ${limitExceeded ? 'border-red-300 bg-red-50' : 'border-gray-100 bg-white shadow-sm'}`}>
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex gap-2 items-center">
                          <span className="font-black text-slate-800 text-lg">Item {item.item_numero}</span>
                          <span className="text-xs font-bold text-slate-500 uppercase px-2 py-1 bg-slate-100 rounded-lg">{item.unidade}</span>
                        </div>
                        <p className="text-sm font-medium text-slate-600 mt-1">{item.descricao}</p>
                      </div>
                      
                      <div className="flex flex-col gap-1 items-end min-w-[200px]">
                        <div className="text-[10px] font-black uppercase text-gray-400">Total Contratado: {item.quantidade}</div>
                        <div className="text-[10px] font-black uppercase text-blue-500">Saldo: {remaining}</div>
                        <div className="text-[10px] font-black uppercase text-black">Valor Unitário: {formatMoney(item.valor_unitario)}</div>
                      </div>
                      
                      <div className="flex flex-col gap-2 min-w-[200px]">
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 uppercase tracking-widest">QTD</span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={formItems[item.id]?.quantidade || ''}
                            onChange={(e) => updateItemQty(item.id, e.target.value)}
                            className={`w-full pl-12 pr-4 py-3 bg-slate-50 border rounded-xl outline-none focus:ring-2 font-black text-right ${limitExceeded ? 'border-red-400 text-red-700 focus:ring-red-500' : 'border-slate-200 focus:ring-blue-500'}`}
                          />
                        </div>
                        {limitExceeded && <div className="text-[10px] font-bold text-red-600 flex items-center gap-1 justify-end"><AlertTriangle size={12} /> Limite Excedido</div>}
                      </div>
                      
                      <div className="flex flex-col gap-1 items-end min-w-[150px] bg-slate-50 p-2 rounded-xl">
                        <div className="text-[10px] font-black uppercase text-gray-400 text-right">Valor Medido</div>
                        <div className="text-sm font-black text-emerald-600 text-right">
                          {formatMoney(currentQty * (formItems[item.id]?.valorUnitario || item.valor_unitario || 0))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 bg-slate-50 p-6 rounded-[2rem] border border-slate-100">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">
                Ordem de Serviço
              </label>
              <input
                type="text"
                value={ordemServico}
                onChange={(e) => setOrdemServico(e.target.value)}
                placeholder="Informe a Ordem de Serviço"
                className="w-full p-4 bg-white border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800"
              />
            </div>

            <div className="flex flex-col md:flex-row gap-6 mt-6 items-end justify-end">
              {Object.keys(calculatedTaxes).length > 0 && (
                <div className="flex-1 bg-slate-50 p-6 rounded-[2rem] border border-slate-100">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-3">
                    Tributos Calculados (Base: {formatMoney(currentTotal)})
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    {Object.entries(calculatedTaxes).map(([key, value]) => (
                      <div key={key} className="space-y-1">
                        <p className="text-[9px] font-black text-gray-400 uppercase tracking-tight">
                          {key.toUpperCase()} ({contractTaxes[key]}%)
                        </p>
                        <p className="text-xs font-black text-slate-700">{formatMoney(value)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-blue-50/50 p-6 rounded-[2rem] border border-blue-100/50 w-full md:w-[350px]">
                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest block mb-2">
                  Data Vencimento Sugerida para Nota Fiscal
                </label>
                <input
                  type="date"
                  value={dataVencimentoNf}
                  onChange={(e) => setDataVencimentoNf(e.target.value)}
                  className="w-full p-4 bg-white border border-blue-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800"
                />
                <p className="text-[9px] text-blue-400 mt-2 font-medium italic">
                  * Esta data será sugerida no momento da emissão da NF para este BMM.
                </p>
              </div>
            </div>

            <div className="mt-8 p-6 bg-slate-900 rounded-[2rem] text-white flex flex-col md:flex-row items-center justify-between shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 p-8 opacity-10">
                <DollarSign size={100} />
              </div>
              <div className="relative z-10 space-y-1">
                <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest">Valor Total do Boletim</p>
                <p className="text-3xl font-black tracking-tighter text-emerald-400">{formatMoney(currentTotal)}</p>
              </div>
              
              <button 
                onClick={handleSave}
                disabled={saving}
                className="relative z-10 mt-6 md:mt-0 px-8 py-4 bg-blue-600 text-white rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-blue-500 transition-all shadow-lg shadow-blue-500/30 flex items-center gap-3 disabled:opacity-50"
              >
                {saving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
                Confirmar Medição
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal de Aviso BMM Híbrido */}
      {showHybridWarning && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex flex-col items-center text-center gap-4">
              <div className="w-20 h-20 bg-orange-50 rounded-full flex items-center justify-center text-orange-500">
                <AlertTriangle size={40} />
              </div>
              <h3 className="text-xl font-black text-gray-900 uppercase tracking-tight">Operação não permitida</h3>
              <p className="text-gray-500 font-medium italic">
                O BMM Híbrido (99/9999) só pode ser inserido como o primeiro boletim de medição do contrato. 
                Este contrato já possui outros BMMs cadastrados.
              </p>
              <button
                onClick={() => setShowHybridWarning(false)}
                className="mt-4 w-full py-4 bg-slate-900 text-white rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-slate-800 transition-colors"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Aviso Quantidade Zero */}
      {showZeroItemsWarning && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex flex-col items-center text-center gap-4">
              <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center text-red-500">
                <AlertTriangle size={40} />
              </div>
              <h3 className="text-xl font-black text-gray-900 uppercase tracking-tight">Medição Vazia</h3>
              <p className="text-gray-500 font-medium italic">
                Pelo menos um item do contrato deve ter uma quantidade medida maior que zero para que o boletim possa ser gerado.
              </p>
              <div className="w-full space-y-3 mt-4">
                <button
                  onClick={() => setShowZeroItemsWarning(false)}
                  className="w-full py-4 bg-slate-900 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-slate-800 transition-colors"
                >
                  Corrigir Medição
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Sucesso */}
      {showSuccessModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex flex-col items-center text-center gap-4">
              <div className="w-20 h-20 bg-emerald-50 rounded-full flex items-center justify-center text-emerald-500">
                <CheckCircle size={40} />
              </div>
              <h3 className="text-xl font-black text-gray-900 uppercase tracking-tight">Sucesso!</h3>
              <p className="text-gray-500 font-medium italic">
                Boletim de Medição (BMM) salvo com sucesso!
              </p>
              <div className="w-full mt-4">
                <button
                  onClick={onBack}
                  className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-500/20"
                >
                  Ok, Finalizar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
