
import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { 
  Building2, 
  Save, 
  X, 
  AlertCircle,
  Loader2,
  Trash2
} from 'lucide-react';
import { Client } from '../../types';

interface ClientEditModalProps {
  client: Client;
  onClose: () => void;
  onSuccess: () => void;
}

export const ClientEditModal: React.FC<ClientEditModalProps> = ({ client, onClose, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [formData, setFormData] = useState({
    razao_social: client.razao_social || '',
    cnpj_cpf: client.cnpj_cpf || '',
    endereco_comercial: client.endereco_comercial || '',
    telefone_principal: client.telefone_principal || '',
    email_principal: client.email_principal || ''
  });

  // Função para remover máscara (mantém apenas números e letras)
  const unmask = (value: string) => value.replace(/[^a-zA-Z0-9]/g, '');

  // Máscara de CNPJ: 99.999.999/9999-99
  const maskCNPJ = (value: string) => {
    return value
      .replace(/\D/g, '')
      .replace(/^(\d{2})(\d)/, '$1.$2')
      .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/\.(\d{3})(\d)/, '.$1/$2')
      .replace(/(\d{4})(\d)/, '$1-$2')
      .substring(0, 18);
  };

  // Máscara de Telefone: (99) 99999-9999
  const maskPhone = (value: string) => {
    return value
      .replace(/\D/g, '')
      .replace(/^(\d{2})(\d)/, '($1) $2')
      .replace(/(\d{5})(\d)/, '$1-$2')
      .substring(0, 15);
  };

  // Aplicar máscaras iniciais se os dados existirem
  useEffect(() => {
    setFormData({
      ...formData,
      cnpj_cpf: maskCNPJ(client.cnpj_cpf),
      telefone_principal: client.telefone_principal ? maskPhone(client.telefone_principal) : ''
    });
  }, [client]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const cleanCNPJ = unmask(formData.cnpj_cpf);
    const cleanRazao = formData.razao_social.trim();

    if (!cleanRazao) {
      setError("A Razão Social é obrigatória.");
      setLoading(false);
      return;
    }

    if (cleanCNPJ.length !== 14) {
      setError("O CNPJ informado deve conter 14 dígitos.");
      setLoading(false);
      return;
    }

    try {
      const { error: updateError } = await supabase
        .from('clients')
        .update({
          razao_social: cleanRazao,
          cnpj_cpf: cleanCNPJ,
          endereco_comercial: formData.endereco_comercial,
          telefone_principal: unmask(formData.telefone_principal),
          email_principal: formData.email_principal
        })
        .eq('id', client.id);

      if (updateError) throw updateError;
      onSuccess();
    } catch (err: any) {
      setError(err.message || "Erro ao atualizar cadastro.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 overflow-y-auto bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-gray-100 overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in duration-300">
        
        {/* Header do Modal */}
        <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-4">
            <div className="p-2.5 bg-blue-600 text-white rounded-xl shadow-lg shadow-blue-200">
              <Building2 size={24} />
            </div>
            <div>
              <h2 className="text-xl font-black text-gray-900 tracking-tight leading-none mb-1">Editar Cliente</h2>
              <p className="text-xs text-gray-500 font-medium">Atualize as informações cadastrais.</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-white rounded-full text-gray-400 hover:text-gray-600 transition-all border border-transparent hover:border-gray-100"
          >
            <X size={20} />
          </button>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-8 space-y-6">
          
          {error && (
            <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-start gap-3 text-red-600 text-xs font-bold animate-in shake duration-300">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1.5 md:col-span-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block ml-1">
                Razão Social / Nome <span className="text-red-500">*</span>
              </label>
              <input 
                required
                type="text" 
                className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800 transition-all"
                value={formData.razao_social}
                onChange={e => setFormData({...formData, razao_social: e.target.value})}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block ml-1">
                CNPJ <span className="text-red-500">*</span>
              </label>
              <input 
                required
                type="text" 
                className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800 transition-all"
                value={formData.cnpj_cpf}
                onChange={e => setFormData({...formData, cnpj_cpf: maskCNPJ(e.target.value)})}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block ml-1">
                Telefone Principal
              </label>
              <input 
                type="text" 
                className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800 transition-all"
                value={formData.telefone_principal}
                onChange={e => setFormData({...formData, telefone_principal: maskPhone(e.target.value)})}
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block ml-1">
                E-mail de Contato
              </label>
              <input 
                type="email" 
                className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800 transition-all"
                value={formData.email_principal}
                onChange={e => setFormData({...formData, email_principal: e.target.value})}
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block ml-1">
                Endereço Comercial
              </label>
              <textarea 
                className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium text-gray-800 min-h-[100px] transition-all"
                value={formData.endereco_comercial}
                onChange={e => setFormData({...formData, endereco_comercial: e.target.value})}
              />
            </div>
          </div>
        </form>

        {/* Footer do Modal */}
        <div className="p-6 bg-slate-50 border-t border-gray-100 flex items-center justify-between gap-4">
          <button 
            type="button"
            onClick={onClose}
            className="px-6 py-3.5 text-xs font-black uppercase text-gray-400 hover:text-gray-600 transition-all tracking-widest"
          >
            Cancelar
          </button>
          
          <button 
            onClick={handleSave}
            disabled={loading}
            className="flex-1 sm:flex-none flex items-center justify-center gap-3 px-10 py-3.5 bg-blue-600 text-white rounded-2xl font-black uppercase text-xs hover:bg-blue-700 transition-all shadow-xl shadow-blue-200 disabled:bg-gray-400 tracking-widest"
          >
            {loading ? (
              <Loader2 className="animate-spin" size={18} />
            ) : (
              <>
                <Save size={18} /> Salvar Informações
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
