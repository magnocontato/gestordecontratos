import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { supabase } from '../../supabaseClient';
import { 
  BarChart3, 
  ChevronLeft, 
  ChevronRight, 
  Download, 
  Printer, 
  Loader2,
  Calendar
} from 'lucide-react';
import { BMM, Contract } from '../../types';

const MONTHS = [
  'JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO',
  'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'
];
export const InvoicingReport: React.FC = () => {
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonths, setSelectedMonths] = useState<number[]>([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  const [contractStatus, setContractStatus] = useState<'Ativo' | 'Inativo' | 'Todos'>('Ativo');
  const [selectedContractId, setSelectedContractId] = useState<string>('TODOS');
  
  const [loading, setLoading] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [allContractsForFilter, setAllContractsForFilter] = useState<any[]>([]);
  const [bmms, setBmms] = useState<BMM[]>([]);

  useEffect(() => {
    loadFilterData();
  }, []);

  const loadFilterData = async () => {
    try {
      const { data, error } = await supabase
        .from('contracts')
        .select('id, numero_contrato, clients(razao_social)')
        .order('numero_contrato', { ascending: true });
      if (error) throw error;
      setAllContractsForFilter(data || []);
    } catch (error: any) {
      console.error('Erro ao carregar contratos para filtro:', error.message);
    }
  };

  const handleGenerateReport = async () => {
    setLoading(true);
    try {
      // 1. Fetch contracts based on status and selection
      let query = supabase
        .from('contracts')
        .select('*, clients(*)');
      
      if (contractStatus === 'Ativo') {
        query = query.eq('status', 'Ativo');
      } else if (contractStatus === 'Inativo') {
        query = query.in('status', ['Encerrado', 'Rescindido']);
      }
      
      if (selectedContractId !== 'TODOS') {
        query = query.eq('id', selectedContractId);
      }

      const { data: contractsData, error: contractsError } = await query.order('numero_contrato', { ascending: true });
      if (contractsError) throw contractsError;

      // 2. Fetch BMMs for the year and selected months
      const { data: bmmsData, error: bmmsError } = await supabase
        .from('bmm')
        .select('*, bmm_itens(*)')
        .eq('ano_competencia', selectedYear)
        .in('mes_competencia', selectedMonths);

      if (bmmsError) throw bmmsError;

      setContracts(contractsData || []);
      setBmms(bmmsData || []);
      setShowReport(true);
    } catch (error: any) {
      alert('Erro ao gerar relatório: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const getMonthlyValue = (contractId: string, month: number) => {
    const bmm = bmms.find(b => b.contract_id === contractId && b.mes_competencia === month);
    if (!bmm || !bmm.bmm_itens) return 0;
    return bmm.bmm_itens.reduce((sum, item) => sum + (item.valor_total_item || 0), 0);
  };

  const getContractTotal = (contractId: string) => {
    return selectedMonths.reduce((sum, m) => sum + getMonthlyValue(contractId, m), 0);
  };

  const getMonthTotal = (month: number) => {
    return contracts.reduce((sum, contract) => sum + getMonthlyValue(contract.id, month), 0);
  };

  const getGrandTotal = () => {
    return selectedMonths.reduce((sum, m) => sum + getMonthTotal(m), 0);
  };

  const formatCurrency = (value: number) => {
    if (value === 0) return 'R$ -';
    return new Intl.NumberFormat('pt-BR', { 
      style: 'currency', 
      currency: 'BRL',
      minimumFractionDigits: 2
    }).format(value);
  };

  const toggleMonth = (month: number) => {
    setSelectedMonths(prev => 
      prev.includes(month) 
        ? prev.filter(m => m !== month)
        : [...prev, month].sort((a, b) => a - b)
    );
  };

  const selectAllMonths = () => setSelectedMonths([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  const clearMonths = () => setSelectedMonths([]);

  const exportToExcel = () => {
    const wsData: any[][] = [];
    
    // Header 1: Title
    wsData.push([`MAPA DE FATURAMENTO MENSAL - EXERCÍCIO ${selectedYear}`]);
    
    // Header 2: Column Names
    const headerRow: (string | number)[] = ['Nº CONTRATO - CLIENTE / OBJETO'];
    selectedMonths.forEach(m => {
      headerRow.push(MONTHS[m - 1]);
    });
    headerRow.push('VALOR TOTAL');
    wsData.push(headerRow);

    // Data Rows
    contracts.forEach(contract => {
      const row: (string | number)[] = [
        `${contract.numero_contrato} - ${contract.clients?.razao_social || 'N/A'}${contract.objeto ? ` / ${contract.objeto}` : ''}`
      ];
      selectedMonths.forEach(m => {
        row.push(getMonthlyValue(contract.id, m));
      });
      row.push(getContractTotal(contract.id));
      wsData.push(row);
    });

    // Footer: Totals
    const footerRow: (string | number)[] = ['TOTALIZADOR MENSAL'];
    selectedMonths.forEach(m => {
      footerRow.push(getMonthTotal(m));
    });
    footerRow.push(getGrandTotal());
    wsData.push(footerRow);

    // Create Workbook
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(wsData);

    // Basic Styling: Merges
    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: selectedMonths.length + 1 } }
    ];

    // Set column widths
    const wscols = [
      { wch: 50 }, // Contract info
      ...selectedMonths.map(() => ({ wch: 15 })), // Months
      { wch: 18 } // Total
    ];
    ws['!cols'] = wscols;

    XLSX.utils.book_append_sheet(wb, ws, "Faturamento");
    
    // Save file
    XLSX.writeFile(wb, `Faturamento_${selectedYear}.xlsx`);
  };

  if (!showReport) {
    return (
      <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="bg-white p-10 rounded-[2.5rem] shadow-xl shadow-slate-200/50 border border-slate-100">
          <div className="flex items-center gap-4 mb-10">
            <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-3xl flex items-center justify-center shadow-inner">
              <BarChart3 size={32} />
            </div>
            <div>
              <h2 className="text-3xl font-black text-slate-900 tracking-tight">Informações de Faturamento</h2>
              <p className="text-slate-500 font-medium">Informe os parâmetros para emissão do relatório mensal.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Ano e Status */}
            <div className="space-y-6">
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Ano Base</label>
                <select 
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-slate-700"
                >
                  {[2023, 2024, 2025, 2026, 2027].map(y => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Status do Contrato</label>
                <div className="grid grid-cols-3 gap-2 bg-slate-50 p-1.5 rounded-2xl border border-slate-200">
                  {(['Ativo', 'Inativo', 'Todos'] as const).map(status => (
                    <button
                      key={status}
                      onClick={() => setContractStatus(status)}
                      className={`py-2.5 px-4 rounded-xl text-[10px] font-black tracking-widest transition-all uppercase ${
                        contractStatus === status 
                          ? 'bg-white text-blue-600 shadow-sm ring-1 ring-slate-200' 
                          : 'text-slate-400 hover:text-slate-600'
                      }`}
                    >
                      {status === 'Ativo' ? 'ATIVOS' : status === 'Inativo' ? 'INATIVOS' : 'TODOS'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Filtrar por Contrato</label>
                <select 
                  value={selectedContractId}
                  onChange={(e) => setSelectedContractId(e.target.value)}
                  className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-slate-700"
                >
                  <option value="TODOS">TODOS OS CONTRATOS</option>
                  {allContractsForFilter.map(c => (
                    <option key={c.id} value={c.id}>{c.numero_contrato} - {c.clients?.razao_social}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Meses */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Meses de Referência</label>
                <div className="flex gap-3">
                  <button onClick={selectAllMonths} className="text-[9px] font-black text-blue-600 uppercase hover:underline">Todos</button>
                  <button onClick={clearMonths} className="text-[9px] font-black text-slate-400 uppercase hover:underline">Nenhum</button>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {MONTHS.map((month, idx) => {
                  const mNum = idx + 1;
                  const isSelected = selectedMonths.includes(mNum);
                  return (
                    <button
                      key={month}
                      onClick={() => toggleMonth(mNum)}
                      className={`p-3 rounded-xl border text-[10px] font-bold transition-all text-center ${
                        isSelected 
                          ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-100' 
                          : 'bg-white border-slate-200 text-slate-500 hover:border-blue-300'
                      }`}
                    >
                      {month.substring(0, 3)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-12 pt-8 border-t border-slate-100 flex justify-center">
            <button
              onClick={handleGenerateReport}
              disabled={loading || selectedMonths.length === 0}
              className="group relative px-12 py-5 bg-slate-900 text-white rounded-3xl font-black uppercase text-sm tracking-[0.2em] hover:bg-blue-600 transition-all shadow-2xl shadow-slate-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-3 overflow-hidden"
            >
              {loading ? <Loader2 className="animate-spin" size={20} /> : <BarChart3 size={20} className="group-hover:scale-110 transition-transform" />}
              <span>Gerar Agora</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-50 overflow-y-auto animate-in fade-in zoom-in duration-500 p-4 md:p-10 print:p-0 print:bg-white">
      <div className="max-w-[1600px] mx-auto space-y-8 pb-20 print:pb-0 print:space-y-4">
        {/* Full Screen Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-2xl shadow-slate-200/50 print:shadow-none print:border-none print:p-4 no-print">
          <div className="flex items-center gap-5">
            <button 
              onClick={() => setShowReport(false)}
              className="p-4 bg-slate-100 text-slate-600 rounded-2xl hover:bg-slate-200 transition-all active:scale-95"
              title="Voltar para Filtros"
            >
              <ChevronLeft size={24} />
            </button>
            <div>
              <h2 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
                <BarChart3 className="text-blue-600" size={32} /> FATURAMENTO {selectedYear}
              </h2>
              <div className="flex items-center gap-2 mt-1">
                <span className="px-2 py-0.5 bg-blue-50 text-blue-600 rounded text-[10px] font-black uppercase tracking-widest border border-blue-100">
                  {contractStatus}
                </span>
                <span className="text-slate-400 text-xs font-medium">•</span>
                <p className="text-slate-500 font-medium text-sm">
                  {selectedMonths.length} meses selecionados
                </p>
              </div>
            </div>
          </div>

          <div className="flex gap-3">
            <button 
              onClick={() => window.print()}
              className="px-6 py-4 bg-white border border-slate-200 text-slate-600 rounded-2xl hover:bg-slate-50 transition-all shadow-sm flex items-center gap-2 font-black text-[10px] uppercase tracking-widest"
            >
              <Printer size={20} /> Imprimir
            </button>
            <button 
              onClick={exportToExcel}
              className="px-6 py-4 bg-blue-600 text-white rounded-2xl hover:bg-blue-700 transition-all shadow-xl shadow-blue-100 flex items-center gap-2 font-black text-[10px] uppercase tracking-widest"
            >
              <Download size={20} /> Exportar Excel
            </button>
          </div>
        </div>

        {/* Table Container */}
        <div className="bg-white rounded-[3rem] shadow-2xl shadow-slate-300/50 border border-slate-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-slate-900 text-white">
                  <th colSpan={selectedMonths.length + 2} className="px-10 py-6 text-center font-black uppercase tracking-[0.3em] text-sm">
                    MAPA DE FATURAMENTO MENSAL - EXERCÍCIO {selectedYear}
                  </th>
                </tr>
                <tr className="bg-slate-100 text-[10px] font-black text-slate-500 uppercase tracking-widest border-b border-slate-200">
                  <th className="px-10 py-5 text-left border-r border-slate-200 min-w-[350px]">Nº CONTRATO - CLIENTE / OBJETO</th>
                  {selectedMonths.map(mNum => (
                    <th key={mNum} className="px-6 py-5 text-center border-r border-slate-200 min-w-[160px] bg-white/50">
                      {MONTHS[mNum-1]}
                    </th>
                  ))}
                  <th className="px-10 py-5 text-center bg-blue-50/80 text-blue-900 min-w-[180px]">VALOR TOTAL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {contracts.map((contract) => {
                  const total = getContractTotal(contract.id);
                  return (
                    <tr key={contract.id} className="hover:bg-slate-50/50 transition-colors group">
                      <td className="px-10 py-5 border-r border-slate-100">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2">
                            <span className="font-black text-slate-900 text-sm tracking-tight">{contract.numero_contrato}</span>
                            <span className={`w-2 h-2 rounded-full print:hidden ${contract.status === 'Ativo' ? 'bg-emerald-500' : 'bg-slate-300'}`}></span>
                          </div>
                          <span className="text-[11px] text-slate-600 font-bold uppercase leading-tight">{contract.clients?.razao_social || 'N/A'}</span>
                          <span className="text-[9px] text-slate-400 font-medium italic line-clamp-1 group-hover:line-clamp-none transition-all print:hidden">
                            {contract.objeto || 'Sem objeto definido'}
                          </span>
                        </div>
                      </td>
                      {selectedMonths.map(m => {
                        const value = getMonthlyValue(contract.id, m);
                        return (
                          <td key={m} className="px-6 py-5 text-right border-r border-slate-100 font-mono text-[12px] font-bold text-slate-700">
                            {formatCurrency(value)}
                          </td>
                        );
                      })}
                      <td className="px-10 py-5 text-right bg-blue-50/30 font-mono text-sm font-black text-blue-700">
                        {formatCurrency(total)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-slate-900 text-white font-black">
                  <td className="px-10 py-8 border-r border-slate-800 text-xs uppercase tracking-[0.2em]">TOTALIZADOR MENSAL</td>
                  {selectedMonths.map(m => (
                    <td key={m} className="px-6 py-8 text-right border-r border-slate-800 font-mono text-[12px] text-blue-400">
                      {formatCurrency(getMonthTotal(m))}
                    </td>
                  ))}
                  <td className="px-10 py-8 text-right bg-blue-600 font-mono text-base border-l border-blue-500">
                    {formatCurrency(getGrandTotal())}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Footer Info */}
        <div className="flex flex-col md:flex-row gap-6 no-print">
          <div className="flex-1 p-8 bg-blue-900 text-white rounded-[2.5rem] shadow-xl shadow-blue-100 flex items-start gap-6 relative overflow-hidden">
            <BarChart3 className="absolute -bottom-4 -right-4 opacity-10" size={120} />
            <div className="p-4 bg-white/10 rounded-2xl backdrop-blur-sm shrink-0">
              <BarChart3 size={24} />
            </div>
            <div>
              <h4 className="font-black text-[10px] uppercase tracking-[0.2em] mb-2 text-blue-200">Resumo da Amostragem</h4>
              <p className="text-sm font-medium leading-relaxed text-blue-50/80 max-w-xl">
                O relatório apresenta {contracts.length} contratos com status <span className="text-white font-black">{contractStatus}</span>. 
                Os valores são baseados em BMMs confirmados e processados no sistema para o ano de <span className="text-white font-black">{selectedYear}</span>.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
