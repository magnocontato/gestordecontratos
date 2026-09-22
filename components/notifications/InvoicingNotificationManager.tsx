import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { 
  Bell, 
  Plus, 
  Mail, 
  Trash2, 
  Edit2, 
  AlertCircle,
  Loader2,
  Users,
  Clock,
  CheckCircle2
} from 'lucide-react';
import { NotificationAlert, PermissionKey } from '../../types';
import { InvoicingNotificationForm } from './InvoicingNotificationForm';

interface InvoicingNotificationManagerProps {
  hasPermission: (perm: PermissionKey) => boolean;
  checkPermission: (perm: PermissionKey) => boolean;
}

const INVOICING_TYPES = ["SOLICITA NOTA", "ENVIA NOTA", "NOTA PAGA"];

export const InvoicingNotificationManager: React.FC<InvoicingNotificationManagerProps> = ({ hasPermission, checkPermission }) => {
  const [alerts, setAlerts] = useState<NotificationAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingAlert, setEditingAlert] = useState<NotificationAlert | null>(null);

  const [deleteId, setDeleteId] = useState<string | null>(null);

  useEffect(() => {
    fetchAlerts();
  }, []);

  const fetchAlerts = async () => {
    setLoading(true);
    // Fetch only alerts that match the invoicing types OR have the -1 threshold marker
    const { data, error } = await supabase
      .from('notification_alerts')
      .select('*')
      .in('reason', INVOICING_TYPES)
      .eq('days_threshold', -1)
      .order('created_at', { ascending: false });
    
    if (error) console.error('Error fetching invoicing alerts:', error);
    else setAlerts(data || []);
    setLoading(false);
  };

  const handleDeleteAlert = async (id: string) => {
    try {
      console.log('Tentando excluir alerta:', id);
      const { error } = await supabase
        .from('notification_alerts')
        .delete()
        .eq('id', id);
      
      if (error) {
        console.error('Erro retornado pelo Supabase:', error);
        throw error;
      }
      
      console.log('Alerta excluído com sucesso');
      // Atualiza o estado local removendo o alerta imediatamente
      setAlerts(prev => prev.filter(a => a.id !== id));
      setDeleteId(null);
      
      // Recarrega do banco para garantir sincronia
      await fetchAlerts();
    } catch (error: any) {
      console.error('Erro completo na exclusão:', error);
      alert('Não foi possível excluir o alerta. Verifique se você possui permissões de exclusão no banco de dados. Detalhe: ' + (error.message || 'Erro desconhecido'));
      setDeleteId(null);
    }
  };

  if (!hasPermission('NOTIFICACOES_FATURAMENTO_VIEW')) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4 text-center">
        <AlertCircle size={48} className="text-amber-500" />
        <h3 className="text-xl font-bold uppercase tracking-tight">Acesso Restrito</h3>
        <p className="text-gray-500 font-medium">Você não tem permissão para acessar o módulo de notificações de faturamento.</p>
      </div>
    );
  }

  // Check if we can still add more alerts (max 3, 1 of each)
  const canAddMore = alerts.length < INVOICING_TYPES.length;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
        {/* Confirmation Modal for Deletion */}
        {deleteId && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-300">
            <div className="bg-white rounded-3xl shadow-2xl border border-red-50 p-10 max-w-md w-full animate-in zoom-in duration-300 text-center">
              <div className="w-20 h-20 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner">
                <Trash2 size={40} />
              </div>
              <h3 className="text-2xl font-black text-gray-900 mb-2">Excluir Alerta?</h3>
              <p className="text-gray-500 font-medium mb-8 leading-relaxed">
                Esta ação é irreversível. O notificador selecionado será removido permanentemente do sistema.
              </p>
              <div className="flex gap-4">
                <button 
                  onClick={() => setDeleteId(null)}
                  className="flex-1 px-6 py-4 bg-slate-100 text-slate-500 rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-slate-200 transition-all"
                >
                  Cancelar
                </button>
                <button 
                  onClick={() => handleDeleteAlert(deleteId)}
                  className="flex-1 px-6 py-4 bg-red-600 text-white rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-red-700 transition-all shadow-xl shadow-red-100"
                >
                  Sim, Excluir
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm">
        <div>
          <h2 className="text-2xl font-black text-gray-900 uppercase tracking-tight flex items-center gap-2">
            <Bell className="text-blue-600" />
            Notificador de Faturamento
          </h2>
          <p className="text-gray-500 font-medium italic">Gerencie mensagens automáticas baseadas no status do faturamento.</p>
        </div>
        <div className="flex gap-3">
          {hasPermission('NOTIFICACOES_FATURAMENTO_CREATE') && canAddMore && (
            <button
              onClick={() => {
                setEditingAlert(null);
                setIsFormOpen(true);
              }}
              className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-xl shadow-blue-200 transition-all active:scale-95"
            >
              <Plus size={18} />
              NOVO ALERTA
            </button>
          )}
        </div>
      </div>

      <div className="space-y-6">
        <h3 className="text-lg font-black text-gray-900 uppercase tracking-tight flex items-center gap-2 px-2">
          <Clock size={20} className="text-blue-500" />
          Alertas de Faturamento Configurados
        </h3>
        
        {loading ? (
          <div className="bg-white rounded-[2.5rem] p-20 flex flex-col items-center justify-center text-gray-400 gap-4 border border-gray-100 shadow-sm">
            <Loader2 className="animate-spin text-blue-600" size={32} />
            <span className="font-bold uppercase text-[10px] tracking-widest">Sincronizando Alertas...</span>
          </div>
        ) : alerts.length === 0 ? (
          <div className="bg-white rounded-[2.5rem] p-20 text-center flex flex-col items-center gap-4 border border-gray-100 shadow-sm">
            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center text-slate-300">
              <Mail size={32} />
            </div>
            <p className="text-gray-400 font-medium italic">Nenhum alerta de faturamento configurado ainda.</p>
            {canAddMore && (
              <p className="text-[10px] text-blue-500 font-bold uppercase tracking-widest cursor-pointer hover:underline" onClick={() => setIsFormOpen(true)}>
                Clique no botão acima para criar o primeiro alerta.
              </p>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {alerts.map((alert) => (
              <div key={alert.id} className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col border-t-4 border-t-blue-500 animate-in slide-in-from-bottom-2">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h4 className="font-black text-gray-900 uppercase tracking-tight text-lg">{alert.reason}</h4>
                    <div className="flex items-center gap-2 mt-2">
                      <span className={`text-[10px] font-black px-2 py-1 rounded-lg uppercase border ${alert.is_active ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-gray-100 text-gray-400 border-gray-200'}`}>
                        {alert.is_active ? 'Ativo' : 'Inativo'}
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    {hasPermission('NOTIFICACOES_FATURAMENTO_EDIT') && (
                      <button 
                        onClick={() => {
                          setEditingAlert(alert);
                          setIsFormOpen(true);
                        }}
                        className="p-2 hover:bg-blue-50 text-gray-400 hover:text-blue-600 rounded-xl transition-all active:scale-90"
                        title="Editar Alerta"
                      >
                        <Edit2 size={18} />
                      </button>
                    )}
                    {hasPermission('NOTIFICACOES_FATURAMENTO_DELETE') && (
                      <button 
                        onClick={() => setDeleteId(alert.id)}
                        className="p-2 hover:bg-red-50 text-gray-400 hover:text-red-600 rounded-xl transition-all active:scale-90"
                        title="Excluir Alerta"
                      >
                        <Trash2 size={18} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex-1 space-y-4">
                  <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Assunto do E-mail</p>
                    <p className="text-xs font-bold text-gray-700 line-clamp-2 italic">{alert.subject}</p>
                  </div>

                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Conteúdo da Mensagem</p>
                    <p className="text-xs font-medium text-slate-600 line-clamp-3 leading-relaxed">{alert.content}</p>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-gray-50 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex -space-x-2">
                      {alert.recipients.slice(0, 3).map((r, idx) => (
                        <div key={idx} className="w-6 h-6 rounded-full bg-blue-100 border-2 border-white flex items-center justify-center text-[8px] font-black text-blue-600">
                          {idx + 1}
                        </div>
                      ))}
                      {alert.recipients.length > 3 && (
                        <div className="w-6 h-6 rounded-full bg-gray-100 border-2 border-white flex items-center justify-center text-[8px] font-black text-gray-500">
                          +{alert.recipients.length - 3}
                        </div>
                      )}
                    </div>
                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                      {alert.recipients.length} {alert.recipients.length === 1 ? 'destinatário' : 'destinatários'}
                    </span>
                  </div>
                  <Mail size={16} className="text-gray-200" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-8 p-6 bg-blue-50 rounded-[2.5rem] border border-blue-100 flex items-start gap-4">
        <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center shrink-0">
          <AlertCircle size={24} />
        </div>
        <div>
          <h4 className="text-sm font-black text-blue-900 uppercase tracking-tight">O que é o Notificador de Faturamento?</h4>
          <p className="text-xs font-medium text-blue-700 mt-1 leading-relaxed max-w-2xl">
            Este módulo serve para gerenciar os modelos de mensagens que o sistema enviará automaticamente quando um processo de faturamento atingir determinados estágios (Solicitação de Nota, Envio para o Cliente ou Confirmação de Pagamento).
          </p>
        </div>
      </div>

      {isFormOpen && (
        <InvoicingNotificationForm
          alertData={editingAlert}
          existingAlerts={alerts} // Used for duplicate type check
          onClose={() => setIsFormOpen(false)}
          onSuccess={() => {
            setIsFormOpen(false);
            fetchAlerts();
          }}
        />
      )}
    </div>
  );
};
