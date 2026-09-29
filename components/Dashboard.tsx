
import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { 
  FileCheck, 
  Users, 
  DollarSign, 
  ArrowUpRight,
  Clock,
  Briefcase,
  Plus,
  ShieldAlert
} from 'lucide-react';
import { PermissionKey } from '../types';

interface DashboardProps {
  onViewChange: (view: any) => void;
  hasPermission: (key: PermissionKey) => boolean;
}

export const Dashboard: React.FC<DashboardProps> = ({ onViewChange, hasPermission }) => {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalContracts: 0,
    activeContracts: 0,
    totalClients: 0,
    totalValue: 0,
    recentContracts: [] as any[]
  });

  useEffect(() => {
    async function loadStats() {
      setLoading(true);
      const today = new Date().toISOString().split('T')[0];

      const { data: contracts } = await supabase
        .from('contracts')
        .select('*, clients(razao_social), projects(valor_total), addendums(tipo_aditivo, valor_aditivo, data_rescisao, nova_vigencia), bmm(id, bmm_itens(valor_total_item))')
        .order('created_at', { ascending: false });

      const { count: clientsCount } = await supabase
        .from('clients')
        .select('*', { count: 'exact', head: true });
      
      let walletValue = 0;
      let activeContractsCount = 0;

      if (contracts) {
        contracts.forEach(contract => {
          // Lógica de Status e Valor sincronizada com ContractList
          const hasRescisao = contract.addendums?.some((a: any) => a.tipo_aditivo === 'RESCISÃO');
          
          // Cálculo da vigência real
          let realEndDate = new Date(contract.data_fim);
          if (contract.addendums) {
            const vigenciaAddendums = contract.addendums
              .filter((a: any) => a.tipo_aditivo === 'VIGÊNCIA' && a.nova_vigencia)
              .sort((a: any, b: any) => new Date(b.nova_vigencia).getTime() - new Date(a.nova_vigencia).getTime());
            
            if (vigenciaAddendums.length > 0) {
              realEndDate = new Date(vigenciaAddendums[0].nova_vigencia);
            }
          }

          const todayDate = new Date();
          todayDate.setHours(0, 0, 0, 0);
          const isExpired = todayDate > realEndDate;

          const isAtivo = contract.status === 'Ativo' && !hasRescisao && !isExpired;

          if (isAtivo) {
            activeContractsCount++;
            const updatedVal = contract.projects?.reduce((acc: number, p: any) => acc + Number(p.valor_total || 0), 0) || 0;
            walletValue += updatedVal;
          }
        });

        setStats({
          totalContracts: contracts.length,
          activeContracts: activeContractsCount,
          totalClients: clientsCount || 0,
          totalValue: walletValue,
          recentContracts: contracts.slice(0, 5)
        });
      }
      setLoading(false);
    }
    loadStats();
  }, []);

  const cards = [
    { label: 'Clientes', value: stats.totalClients, icon: Users, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Contratos Ativos', value: stats.activeContracts, icon: FileCheck, color: 'text-emerald-600', bg: 'bg-emerald-50' },
    { label: 'Total em Contratos Ativos', value: new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(stats.totalValue), icon: DollarSign, color: 'text-indigo-600', bg: 'bg-indigo-50' },
    { label: 'Contratos Cadastrados', value: stats.totalContracts, icon: Briefcase, color: 'text-amber-600', bg: 'bg-amber-50' },
  ];

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
    </div>
  );

  if (!hasPermission('DASHBOARD_VIEW')) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4 text-center">
        <div className="w-20 h-20 bg-amber-50 text-amber-500 rounded-full flex items-center justify-center mb-2">
          <ShieldAlert size={40} />
        </div>
        <h3 className="text-xl font-black text-gray-900 uppercase tracking-tight">Acesso Restrito</h3>
        <p className="text-gray-500 max-w-md">Seu perfil não possui permissões básicas para visualizar o Dashboard. Entre em contato com o administrador.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {cards.map((card, idx) => (
          <div key={idx} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-between hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <div className={`${card.bg} ${card.color} p-3 rounded-xl`}><card.icon size={20} /></div>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">{card.label}</p>
              <h3 className="text-xl font-bold text-gray-900 mt-1">{card.value}</h3>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-gray-50 flex items-center justify-between">
            <h3 className="font-bold text-gray-800 flex items-center gap-2"><Clock size={18} className="text-blue-500" /> Atividades Recentes</h3>
            {hasPermission('CONTRATOS_VIEW') && (
              <button onClick={() => onViewChange('contracts')} className="text-sm text-blue-600 font-semibold hover:underline flex items-center gap-1">Ver todos <ArrowUpRight size={14} /></button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-[10px] font-black text-gray-400 uppercase tracking-widest">
                <tr>
                  <th className="px-6 py-4">Nº Contrato</th>
                  <th className="px-6 py-4">Cliente</th>
                  <th className="px-6 py-4 text-right">Valor</th>
                  <th className="px-6 py-4 text-right">Saldo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {stats.recentContracts.map(c => {
                  const updatedVal = c.projects?.reduce((acc: number, p: any) => acc + Number(p.valor_total || 0), 0) || 0;
                  const measuredValue = (c.bmm || []).reduce((acc: number, b: any) => {
                    const bmmTotal = (b.bmm_itens || []).reduce((sum: number, item: any) => sum + Number(item.valor_total_item || 0), 0) || 0;
                    return acc + bmmTotal;
                  }, 0) || 0;
                  const saldo = updatedVal - measuredValue;
                  const formatCurrency = (val: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(val);
                  
                  return (
                    <tr key={c.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 font-bold text-blue-600">{c.numero_contrato}</td>
                      <td className="px-6 py-4 font-medium">{c.clients?.razao_social}</td>
                      <td className="px-6 py-4 text-right font-semibold">{formatCurrency(updatedVal)}</td>
                      <td className="px-6 py-4 text-right font-black text-emerald-600">{formatCurrency(saldo)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        <div className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl p-8 text-white shadow-xl flex flex-col justify-between">
          <div>
            <h3 className="text-xl font-bold mb-2">Gestão Ágil</h3>
            <p className="text-blue-100 text-sm leading-relaxed">Monitore aditivos, itens e vigência em tempo real com cálculos automáticos de reajuste.</p>
          </div>
          <div className="space-y-3 mt-8">
            {hasPermission('CONTRATOS_CREATE') && (
              <button onClick={() => onViewChange('new-contract')} className="w-full bg-white text-blue-600 py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-blue-50 transition-colors"><Plus size={18} /> Novo Contrato</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
