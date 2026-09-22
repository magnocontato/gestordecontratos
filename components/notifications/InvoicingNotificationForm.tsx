import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { 
  X, 
  CheckCircle2, 
  Loader2, 
  Users, 
  Mail, 
  Info,
  AlertTriangle
} from 'lucide-react';
import { NotificationAlert, Profile } from '../../types';

interface InvoicingNotificationFormProps {
  alertData: NotificationAlert | null;
  existingAlerts: NotificationAlert[];
  onClose: () => void;
  onSuccess: () => void;
}

const ALERT_TYPES = ["SOLICITA NOTA", "ENVIA NOTA", "NOTA PAGA"];

const TYPE_TAGS: Record<string, string[]> = {
  "SOLICITA NOTA": ['[NOME_USUARIO]', '[EMAIL_USUARIO]', '[NUMERO_CONTRATO]', '[OBJETO_CONTRATO]', '[NOME_CLIENTE]', '[CNPJ_CLIENTE]', '[ENDERECO_CLIENTE]', '[MES_REFERENCIA]', '[ANO_REFERENCIA]', '[VECTO_NF]', '[VALOR_BMM]', '[TRIBUTOS_CONTRATO]', '[CENTRO_CUSTO]', '[DADOS_BANCARIOS]', '[INFORMACOES_CONTRATO]', '[TRANSPARENCIA_FISCAL]'],
  "ENVIA NOTA": ['[NOME_USUARIO]', '[EMAIL_USUARIO]', '[NUMERO_CONTRATO]', '[OBJETO_CONTRATO]', '[NOME_CLIENTE]', '[CNPJ_CLIENTE]', '[ENDERECO_CLIENTE]', '[MES_REFERENCIA]', '[ANO_REFERENCIA]', '[VECTO_NF]', '[VALOR_BMM]', '[NUMERO_NF]', '[LINK_NF]', '[TRIBUTOS_CONTRATO]', '[CENTRO_CUSTO]', '[DADOS_BANCARIOS]', '[INFORMACOES_CONTRATO]', '[TRANSPARENCIA_FISCAL]'],
  "NOTA PAGA": ['[NOME_USUARIO]', '[EMAIL_USUARIO]', '[NUMERO_CONTRATO]', '[OBJETO_CONTRATO]', '[NOME_CLIENTE]', '[CNPJ_CLIENTE]', '[ENDERECO_CLIENTE]', '[MES_REFERENCIA]', '[ANO_REFERENCIA]', '[VECTO_NF]', '[VALOR_BMM]', '[NUMERO_NF]', '[LINK_NF]', '[DATA_PAGAMENTO]', '[VALOR_PAGO]', '[TRIBUTOS_CONTRATO]', '[CENTRO_CUSTO]', '[DADOS_BANCARIOS]', '[INFORMACOES_CONTRATO]', '[TRANSPARENCIA_FISCAL]']
};

export const InvoicingNotificationForm: React.FC<InvoicingNotificationFormProps> = ({ alertData, existingAlerts, onClose, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [formData, setFormData] = useState<Partial<NotificationAlert>>({
    reason: '',
    days_threshold: -1, // Hidden marker for invoicing alerts
    subject: '',
    content: '',
    recipients: [],
    external_recipients: [],
    is_active: true
  });
  const [newExternalEmail, setNewExternalEmail] = useState('');

  useEffect(() => {
    fetchProfiles();
    if (alertData) {
      setFormData({
        ...alertData,
        external_recipients: alertData.external_recipients || []
      });
    } else {
      // Default type if creating new
      const availableTypes = ALERT_TYPES.filter(type => !existingAlerts.some(a => a.reason === type));
      if (availableTypes.length > 0) {
        setFormData(prev => ({ ...prev, reason: availableTypes[0] }));
      }
    }
  }, [alertData, existingAlerts]);

  const fetchProfiles = async () => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('nome');
    
    if (error) console.error('Error fetching profiles:', error);
    else setProfiles(data || []);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Check if already exists (should be handled by dropdown options but let's be safe)
      const duplicate = existingAlerts.find(a => a.reason === formData.reason && a.id !== alertData?.id);
      if (duplicate) {
        throw new Error(`Já existe um alerta configurado para o tipo "${formData.reason}".`);
      }

      if (alertData) {
        const { error } = await supabase
          .from('notification_alerts')
          .update(formData)
          .eq('id', alertData.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('notification_alerts')
          .insert([formData]);
        if (error) throw error;
      }
      onSuccess();
    } catch (error: any) {
      window.alert('Erro ao salvar alerta: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleRecipient = (profileId: string) => {
    const current = formData.recipients || [];
    if (current.includes(profileId)) {
      setFormData({ ...formData, recipients: current.filter(id => id !== profileId) });
    } else {
      setFormData({ ...formData, recipients: [...current, profileId] });
    }
  };

  const addExternalEmail = () => {
    if (!newExternalEmail) return;
    if (!newExternalEmail.includes('@')) {
      window.alert('Por favor, insira um e-mail válido.');
      return;
    }
    const current = formData.external_recipients || [];
    if (current.includes(newExternalEmail)) {
      window.alert('Este e-mail já foi adicionado.');
      return;
    }
    setFormData({ ...formData, external_recipients: [...current, newExternalEmail] });
    setNewExternalEmail('');
  };

  const removeExternalEmail = (email: string) => {
    const current = formData.external_recipients || [];
    setFormData({ ...formData, external_recipients: current.filter(e => e !== email) });
  };

  const availableTypes = alertData 
    ? ALERT_TYPES 
    : ALERT_TYPES.filter(type => !existingAlerts.some(a => a.reason === type));

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden my-auto animate-in zoom-in-95 duration-200">
        <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center">
              <Mail size={20} />
            </div>
            <div>
              <h3 className="text-xl font-black text-gray-900 uppercase tracking-tight">
                {alertData ? 'Editar Alerta' : 'Novo Alerta de Faturamento'}
              </h3>
              <p className="text-xs text-gray-500 font-bold uppercase tracking-widest">Configuração de Mensagem Automática</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-200 rounded-full transition-colors">
            <X size={24} className="text-gray-400" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Left Column: Basic Info */}
            <div className="space-y-6">
              <div>
                <label className="block text-xs font-black text-gray-500 uppercase tracking-widest mb-2 flex items-center gap-2">
                  <Info size={14} className="text-blue-500" />
                  Tipo de Alerta
                </label>
                <select
                  value={formData.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-black focus:ring-2 focus:ring-blue-500 outline-none"
                  required
                  disabled={!!alertData} // Don't let change type after creation? Actually, better to restrict to available types
                >
                  {alertData && <option value={alertData.reason}>{alertData.reason}</option>}
                  {!alertData && availableTypes.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-black text-gray-500 uppercase tracking-widest mb-2">Assunto do E-mail</label>
                <input
                  type="text"
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="Ex: NOTIFICAÇÃO: Solicitação de Nota Fiscal - [NUMERO_CONTRATO]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-black text-gray-500 uppercase tracking-widest mb-2">Conteúdo da Mensagem</label>
                <textarea
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none min-h-[150px]"
                  placeholder="Olá [NOME_USUARIO], favor providenciar a nota fiscal do BMM referência [MES_REFERENCIA]/[ANO_REFERENCIA] do contrato [NUMERO_CONTRATO]."
                  required
                />
                <div className="mt-2 p-3 bg-blue-50 rounded-xl border border-blue-100">
                  <p className="text-[10px] font-black text-blue-600 uppercase tracking-widest mb-1">Tags Disponíveis:</p>
                  <div className="flex flex-wrap gap-2">
                    {(TYPE_TAGS[formData.reason || ''] || []).map(tag => (
                      <code key={tag} className="text-[10px] bg-white px-1.5 py-0.5 rounded border border-blue-200 text-blue-700 font-mono">{tag}</code>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-2xl border border-gray-200 transition-all hover:bg-white hover:border-blue-200">
                <input
                  type="checkbox"
                  id="is_active"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="w-5 h-5 text-blue-600 rounded-lg focus:ring-blue-500 cursor-pointer"
                />
                <label htmlFor="is_active" className="text-sm font-black text-gray-700 cursor-pointer uppercase tracking-tight">Alerta Ativo</label>
              </div>
            </div>

            {/* Right Column: Recipients */}
            <div className="space-y-4">
              <label className="block text-xs font-black text-gray-500 uppercase tracking-widest flex items-center gap-2">
                <Users size={14} className="text-blue-500" />
                Destinatários (Usuários Designados)
              </label>
              <div className="bg-gray-50 border border-gray-200 rounded-2xl overflow-hidden flex flex-col h-[450px]">
                <div className="p-3 bg-white border-b border-gray-200">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Selecione os usuários que receberão este alerta</p>
                </div>
                <div className="flex-1 overflow-y-auto p-2 space-y-1">
                  {profiles.length === 0 ? (
                    <div className="p-8 text-center text-gray-400">
                      <Loader2 size={24} className="animate-spin mx-auto mb-2" />
                      <p className="text-[10px] font-bold uppercase tracking-widest">Carregando usuários...</p>
                    </div>
                  ) : (
                    profiles.map(profile => (
                      <button
                        key={profile.id}
                        type="button"
                        onClick={() => toggleRecipient(profile.id)}
                        className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${
                          formData.recipients?.includes(profile.id)
                            ? 'bg-blue-600 text-white shadow-md'
                            : 'hover:bg-gray-200 text-gray-700'
                        }`}
                      >
                        <img 
                          src={`https://ui-avatars.com/api/?name=${profile.nome}&background=random&color=fff`}
                          alt="" 
                          className="w-8 h-8 rounded-full border border-white/20"
                        />
                        <div className="text-left">
                          <p className="text-sm font-bold leading-tight">{profile.nome}</p>
                          <p className={`text-[10px] font-medium ${formData.recipients?.includes(profile.id) ? 'text-blue-100' : 'text-gray-400'}`}>
                            {profile.role} • {profile.email}
                          </p>
                        </div>
                        {formData.recipients?.includes(profile.id) && (
                          <CheckCircle2 size={16} className="ml-auto" />
                        )}
                      </button>
                    ))
                  )}
                </div>
              </div>
              <p className="text-[10px] text-gray-400 font-medium italic">
                * Os usuários selecionados receberão um e-mail individual quando as condições do alerta forem atendidas.
              </p>

              {/* External Emails Section */}
              <div className="pt-4 border-t border-gray-100">
                <label className="block text-xs font-black text-gray-500 uppercase tracking-widest flex items-center gap-2 mb-3">
                  <Mail size={14} className="text-blue-500" />
                  E-mails Avulsos (Externos)
                </label>
                
                <div className="flex gap-2 mb-4">
                  <input
                    type="email"
                    value={newExternalEmail}
                    onChange={(e) => setNewExternalEmail(e.target.value)}
                    placeholder="novo@email.com"
                    className="flex-1 p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addExternalEmail();
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={addExternalEmail}
                    className="p-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors"
                  >
                    <CheckCircle2 size={20} />
                  </button>
                </div>

                <div className="flex flex-wrap gap-2 max-h-[120px] overflow-y-auto pr-1">
                  {formData.external_recipients?.length === 0 ? (
                    <p className="text-[10px] text-gray-400 font-medium uppercase tracking-widest py-2">Nenhum e-mail avulso cadastrado.</p>
                  ) : (
                    formData.external_recipients?.map(email => (
                      <div 
                        key={email}
                        className="flex items-center gap-2 px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg border border-gray-200 group transition-all hover:bg-gray-200"
                      >
                        <span className="text-[11px] font-bold">{email}</span>
                        <button
                          type="button"
                          onClick={() => removeExternalEmail(email)}
                          className="text-gray-400 hover:text-red-500 transition-colors"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-6 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-3 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-xl font-bold text-sm transition-all uppercase tracking-widest"
            >
              CANCELAR
            </button>
            <button
              type="submit"
              disabled={loading || !formData.reason}
              className="px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-sm transition-all flex items-center gap-2 disabled:opacity-50 uppercase tracking-widest shadow-xl shadow-blue-200"
            >
              {loading ? <Loader2 className="animate-spin" size={18} /> : <CheckCircle2 size={18} />}
              {alertData ? 'SALVAR ALTERAÇÕES' : 'CRIAR ALERTA'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
