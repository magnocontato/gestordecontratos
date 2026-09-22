
import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { 
  X, 
  CheckCircle2, 
  Loader2, 
  Users, 
  Mail, 
  Clock,
  Info
} from 'lucide-react';
import { NotificationAlert, Profile } from '../../types';

interface NotificationFormProps {
  alertData: NotificationAlert | null;
  onClose: () => void;
  onSuccess: () => void;
}

export const NotificationForm: React.FC<NotificationFormProps> = ({ alertData, onClose, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [formData, setFormData] = useState<Partial<NotificationAlert>>({
    reason: '',
    days_threshold: 30,
    subject: '',
    content: '',
    recipients: [],
    is_active: true
  });

  useEffect(() => {
    fetchProfiles();
    if (alertData) {
      setFormData(alertData);
    }
  }, [alertData]);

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

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden my-auto">
        <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center">
              <Mail size={20} />
            </div>
            <div>
              <h3 className="text-xl font-black text-gray-900 uppercase tracking-tight">
                {alertData ? 'Editar Alerta' : 'Novo Alerta de Vencimento'}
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
                  Motivo / Identificação do Alerta
                </label>
                <input
                  type="text"
                  value={formData.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="Ex: Aviso de 30 dias para vencimento"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-black text-gray-500 uppercase tracking-widest mb-2 flex items-center gap-2">
                  <Clock size={14} className="text-blue-500" />
                  Dias de Antecedência
                </label>
                <div className="flex items-center gap-4">
                  <input
                    type="number"
                    value={formData.days_threshold}
                    onChange={(e) => setFormData({ ...formData, days_threshold: parseInt(e.target.value) })}
                    className="w-32 p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                    min="1"
                    required
                  />
                  <span className="text-sm text-gray-500 font-medium">dias ou menos antes do vencimento real</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-black text-gray-500 uppercase tracking-widest mb-2">Assunto do E-mail</label>
                <input
                  type="text"
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="Ex: ALERTA: Contrato [NUMERO_CONTRATO] próximo ao vencimento"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-black text-gray-500 uppercase tracking-widest mb-2">Conteúdo da Mensagem</label>
                <textarea
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none min-h-[150px]"
                  placeholder="Olá [NOME_USUARIO], o contrato [NUMERO_CONTRATO] do cliente [NOME_CLIENTE] vencerá em [DATA_FIM_CONTRATO]."
                  required
                />
                <div className="mt-2 p-3 bg-blue-50 rounded-xl border border-blue-100">
                  <p className="text-[10px] font-black text-blue-600 uppercase tracking-widest mb-1">Tags Disponíveis:</p>
                  <div className="flex flex-wrap gap-2">
                    {['[NOME_USUARIO]', '[EMAIL_USUARIO]', '[MOTIVO_NOTIFICACAO]', '[DIAS_FALTANTES]', '[NUMERO_CONTRATO]', '[OBJETO_CONTRATO]', '[NOME_CLIENTE]', '[CNPJ_CLIENTE]', '[ENDERECO_CLIENTE]', '[DATA_FIM_CONTRATO]'].map(tag => (
                      <code key={tag} className="text-[10px] bg-white px-1.5 py-0.5 rounded border border-blue-200 text-blue-700 font-mono">{tag}</code>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-2xl border border-gray-200">
                <input
                  type="checkbox"
                  id="is_active"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="w-5 h-5 text-blue-600 rounded-lg focus:ring-blue-500"
                />
                <label htmlFor="is_active" className="text-sm font-bold text-gray-700 cursor-pointer">Alerta Ativo</label>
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
                  {profiles.map(profile => (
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
                  ))}
                </div>
              </div>
              <p className="text-[10px] text-gray-400 font-medium italic">
                * Os usuários selecionados receberão um e-mail individual quando as condições do alerta forem atendidas.
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-6 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-3 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-xl font-bold text-sm transition-all"
            >
              CANCELAR
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-sm transition-all flex items-center gap-2 disabled:opacity-50"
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
