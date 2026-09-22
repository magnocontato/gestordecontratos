
import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { 
  Bell, 
  Plus, 
  Mail, 
  Settings, 
  Play, 
  Trash2, 
  Edit2, 
  CheckCircle2, 
  AlertCircle,
  Loader2,
  Users,
  Clock
} from 'lucide-react';
import { NotificationAlert, Profile, PermissionKey } from '../../types';
import { NotificationForm } from './NotificationForm';

interface NotificationManagerProps {
  hasPermission: (perm: PermissionKey) => boolean;
  checkPermission: (perm: PermissionKey) => boolean;
}

export const NotificationManager: React.FC<NotificationManagerProps> = ({ hasPermission, checkPermission }) => {
  const [alerts, setAlerts] = useState<NotificationAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingAlert, setEditingAlert] = useState<NotificationAlert | null>(null);
  const [runningCheck, setRunningCheck] = useState(false);
  const [checkResult, setCheckResult] = useState<{ success: boolean; message: string } | null>(null);

  // SMTP Settings State
  const [smtpSettings, setSmtpSettings] = useState({
    host: '',
    port: '',
    user: '',
    pass: '',
    fromName: '',
    fromEmail: ''
  });
  const [savingSmtp, setSavingSmtp] = useState(false);

  const [deleteId, setDeleteId] = useState<string | null>(null);

  useEffect(() => {
    fetchAlerts();
    fetchSmtpSettings();
  }, []);

  const fetchAlerts = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('notification_alerts')
      .select('*')
      .neq('days_threshold', -1) // Exclude invoicing alerts
      .order('created_at', { ascending: false });
    
    if (error) console.error('Error fetching alerts:', error);
    else setAlerts(data || []);
    setLoading(false);
  };

  const fetchSmtpSettings = async () => {
    const { data, error } = await supabase
      .from('app_settings')
      .select('*')
      .eq('key', 'smtp_config')
      .single();
    
    if (data) {
      setSmtpSettings(data.value);
    }
  };

  const [testingSmtp, setTestingSmtp] = useState(false);

  const handleTestSmtp = async () => {
    setTestingSmtp(true);
    setCheckResult(null);
    try {
      const response = await fetch('/api/notifications/test-smtp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(smtpSettings)
      });
      
      let data;
      const contentType = response.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        data = await response.json();
      } else {
        const text = await response.text();
        throw new Error(text || `Erro do servidor (${response.status})`);
      }
      
      setCheckResult({ success: response.ok, message: data.message || data.error });
    } catch (error: any) {
      setCheckResult({ success: false, message: 'Erro ao conectar com o servidor: ' + error.message });
    } finally {
      setTestingSmtp(false);
    }
  };

  const handleSaveSmtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSmtp(true);
    const { error } = await supabase
      .from('app_settings')
      .upsert({ key: 'smtp_config', value: smtpSettings }, { onConflict: 'key' });
    
    if (error) alert('Erro ao salvar configurações SMTP: ' + error.message);
    else alert('Configurações SMTP salvas com sucesso!');
    setSavingSmtp(false);
  };

  const handleDeleteAlert = async (id: string) => {
    try {
      const { error } = await supabase
        .from('notification_alerts')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
      
      setAlerts(prev => prev.filter(a => a.id !== id));
      setDeleteId(null);
      await fetchAlerts();
    } catch (error: any) {
      alert('Erro ao excluir alerta: ' + error.message);
      setDeleteId(null);
    }
  };

  const handleRunCheck = async () => {
    setRunningCheck(true);
    setCheckResult(null);
    try {
      const response = await fetch('/api/notifications/check-now', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      let data;
      const contentType = response.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        data = await response.json();
      } else {
        const text = await response.text();
        throw new Error(text || `Erro do servidor (${response.status})`);
      }
      
      setCheckResult({ 
        success: response.ok, 
        message: response.ok ? 'Verificação feita com sucesso!' : (data.message || data.error) 
      });
    } catch (error: any) {
      setCheckResult({ success: false, message: 'Erro ao conectar com o servidor: ' + error.message });
    } finally {
      setRunningCheck(false);
    }
  };

  if (!hasPermission('NOTIFICACOES_VENCIMENTOS_VIEW')) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4 text-center">
        <AlertCircle size={48} className="text-amber-500" />
        <h3 className="text-xl font-bold">Acesso Restrito</h3>
        <p className="text-gray-500">Você não tem permissão para acessar o módulo de notificações de vencimentos.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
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
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
        <div>
          <h2 className="text-2xl font-black text-gray-900 uppercase tracking-tight flex items-center gap-2">
            <Bell className="text-blue-600" />
            Notificador de Vencimentos
          </h2>
          <p className="text-gray-500 text-sm">Gerencie alertas automáticos para contratos próximos ao vencimento.</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={handleRunCheck}
            disabled={runningCheck}
            className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold text-sm transition-all disabled:opacity-50"
          >
            {runningCheck ? <Loader2 className="animate-spin" size={18} /> : <Play size={18} />}
            EXECUTAR VERIFICAÇÃO AGORA
          </button>
          {hasPermission('NOTIFICACOES_VENCIMENTOS_CREATE') && (
            <button
              onClick={() => {
                setEditingAlert(null);
                setIsFormOpen(true);
              }}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-sm transition-all"
            >
              <Plus size={18} />
              NOVO ALERTA
            </button>
          )}
        </div>
      </div>

      {checkResult && (
        <div className={`p-4 rounded-xl flex items-start gap-3 ${checkResult.success ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
          {checkResult.success ? <CheckCircle2 size={20} className="mt-0.5 shrink-0" /> : <AlertCircle size={20} className="mt-0.5 shrink-0" />}
          <div className="text-sm font-medium whitespace-pre-line flex-1">{checkResult.message}</div>
          <button onClick={() => setCheckResult(null)} className="ml-auto text-xs font-bold uppercase shrink-0">Fechar</button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Alerts List */}
        <div className="lg:col-span-2 space-y-4">
          <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
            <Clock size={20} className="text-blue-500" />
            Alertas Configurados
          </h3>
          
          {loading ? (
            <div className="flex justify-center p-12">
              <Loader2 className="animate-spin text-blue-500" size={32} />
            </div>
          ) : alerts.length === 0 ? (
            <div className="bg-white p-12 rounded-2xl border border-dashed border-gray-300 text-center">
              <Mail className="mx-auto text-gray-300 mb-4" size={48} />
              <p className="text-gray-500">Nenhum alerta configurado ainda.</p>
            </div>
          ) : (
            <div className="grid gap-4">
              {alerts.map((alert) => (
                <div key={alert.id} className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h4 className="font-bold text-gray-900">{alert.reason}</h4>
                      <div className="flex items-center gap-4 mt-1">
                        <span className="text-xs font-black bg-blue-50 text-blue-600 px-2 py-1 rounded-md uppercase">
                          {alert.days_threshold} dias ou menos antes
                        </span>
                        <span className={`text-xs font-black px-2 py-1 rounded-md uppercase ${alert.is_active ? 'bg-emerald-50 text-emerald-600' : 'bg-gray-100 text-gray-500'}`}>
                          {alert.is_active ? 'Ativo' : 'Inativo'}
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {hasPermission('NOTIFICACOES_VENCIMENTOS_EDIT') && (
                        <button 
                          onClick={() => {
                            setEditingAlert(alert);
                            setIsFormOpen(true);
                          }}
                          className="p-2 hover:bg-gray-100 rounded-lg text-gray-500 transition-colors"
                        >
                          <Edit2 size={16} />
                        </button>
                      )}
                      {hasPermission('NOTIFICACOES_VENCIMENTOS_DELETE') && (
                        <button 
                          onClick={() => setDeleteId(alert.id)}
                          className="p-2 hover:bg-red-50 rounded-lg text-red-500 transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="text-sm text-gray-600 line-clamp-2 mb-3">
                    <span className="font-bold">Assunto:</span> {alert.subject}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-gray-500">
                    <Users size={14} />
                    <span>{alert.recipients.length} destinatários</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* SMTP Settings */}
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
            <Settings size={20} className="text-blue-500" />
            Configuração SMTP
          </h3>
          <div className="bg-blue-50 border border-blue-100 p-4 rounded-2xl mb-4">
            <h4 className="text-xs font-black text-blue-700 uppercase mb-2 flex items-center gap-1">
              <AlertCircle size={14} /> Dica para Outlook / Office 365
            </h4>
            <p className="text-[10px] text-blue-600 leading-relaxed">
              Se estiver usando Outlook, use o host <b>smtp.office365.com</b> e porta <b>587</b>. 
              Certifique-se de que o <b>SMTP AUTH</b> está habilitado no painel do administrador 
              ou use uma <b>Senha de Aplicativo</b> se tiver MFA ativo.
            </p>
          </div>
          <form onSubmit={handleSaveSmtp} className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
            <div>
              <label className="block text-xs font-black text-gray-500 uppercase tracking-widest mb-1">Host SMTP</label>
              <input
                type="text"
                value={smtpSettings.host}
                onChange={(e) => setSmtpSettings({ ...smtpSettings, host: e.target.value })}
                className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="smtp.exemplo.com"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-black text-gray-500 uppercase tracking-widest mb-1">Porta</label>
                <input
                  type="text"
                  value={smtpSettings.port}
                  onChange={(e) => setSmtpSettings({ ...smtpSettings, port: e.target.value })}
                  className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="587"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-black text-gray-500 uppercase tracking-widest mb-1">Usuário</label>
                <input
                  type="text"
                  value={smtpSettings.user}
                  onChange={(e) => setSmtpSettings({ ...smtpSettings, user: e.target.value })}
                  className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="user@exemplo.com"
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-black text-gray-500 uppercase tracking-widest mb-1">Senha</label>
              <input
                type="password"
                value={smtpSettings.pass}
                onChange={(e) => setSmtpSettings({ ...smtpSettings, pass: e.target.value })}
                className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="••••••••"
                required
              />
            </div>
            <hr className="border-gray-100" />
            <div>
              <label className="block text-xs font-black text-gray-500 uppercase tracking-widest mb-1">Nome do Remetente</label>
              <input
                type="text"
                value={smtpSettings.fromName}
                onChange={(e) => setSmtpSettings({ ...smtpSettings, fromName: e.target.value })}
                className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="Sistema de Contratos"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-black text-gray-500 uppercase tracking-widest mb-1">E-mail do Remetente</label>
              <input
                type="email"
                value={smtpSettings.fromEmail}
                onChange={(e) => setSmtpSettings({ ...smtpSettings, fromEmail: e.target.value })}
                className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="noreply@exemplo.com"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleTestSmtp}
                disabled={testingSmtp || savingSmtp}
                className="py-3 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {testingSmtp ? <Loader2 className="animate-spin" size={18} /> : <Play size={18} />}
                TESTAR CONEXÃO
              </button>
              <button
                type="submit"
                disabled={savingSmtp || testingSmtp}
                className="py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {savingSmtp ? <Loader2 className="animate-spin" size={18} /> : <CheckCircle2 size={18} />}
                SALVAR
              </button>
            </div>
          </form>
        </div>
      </div>

      {isFormOpen && (
        <NotificationForm
          alertData={editingAlert}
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
