
import React, { useState } from 'react';
import { supabase } from '../../supabaseClient';
import { 
  Building2, 
  Save, 
  X, 
  ChevronLeft,
  AlertCircle
} from 'lucide-react';

interface ClientFormProps {
  onCancel: () => void;
  onSuccess: () => void;
}

export const ClientForm: React.FC<ClientFormProps> = ({ onCancel, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    razao_social: '',
    cnpj_cpf: '',
    endereco_comercial: '',
    telefone_principal: '',
    email_principal: ''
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    
    // Validações de Front-end
    const cleanCNPJ = unmask(formData.cnpj_cpf);
    const cleanRazao = formData.razao_social.trim();

    if (!cleanRazao) {
      setError("A Razão Social/Nome é obrigatória.");
      return;
    }

    if (cleanCNPJ.length !== 14) {
      setError("O CNPJ informado é inválido. Certifique-se de digitar os 14 números.");
      return;
    }

    setLoading(true);
    try {
      // Gravação apenas de números e letras no banco de dados
      const payload = {
        ...formData,
        razao_social: cleanRazao,
        cnpj_cpf: cleanCNPJ,
        telefone_principal: unmask(formData.telefone_principal)
      };

      const { error: supabaseError } = await supabase
        .from('clients')
        .insert(payload);

      if (supabaseError) throw supabaseError;
      onSuccess();
    } catch (err: any) {
      setError("Erro ao salvar cliente: " + (err.message || "Tente novamente."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <button onClick={onCancel} className="p-2.5 hover:bg-white rounded-xl border border-gray-200 text-gray-500 transition-all shadow-sm">
            <ChevronLeft size={20} />
          </button>
          <div>
            <h2 className="text-2xl font-black text-gray-900 tracking-tight">Novo Cliente</h2>
            <p className="text-gray-500 text-sm font-medium">Cadastre os dados da empresa ou pessoa física.</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-3xl shadow-xl shadow-gray-200/50 border border-gray-100 p-10">
        <form onSubmit={handleSave} className="space-y-8">
          
          {error && (
            <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-start gap-3 text-red-600 text-sm font-bold animate-in shake duration-300">
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1.5 md:col-span-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                <Building2 size={12} className="text-blue-500" /> Razão Social / Nome <span className="text-red-500">*</span>
              </label>
              <input 
                required
                type="text" 
                className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800"
                placeholder="Ex: Empresa de Engenharia LTDA"
                value={formData.razao_social}
                onChange={e => setFormData({...formData, razao_social: e.target.value})}
              />
            </div>
            
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                CNPJ <span className="text-red-500">*</span>
              </label>
              <input 
                required
                type="text" 
                className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800"
                placeholder="00.000.000/0000-00"
                value={formData.cnpj_cpf}
                onChange={e => setFormData({...formData, cnpj_cpf: maskCNPJ(e.target.value)})}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                Telefone Principal
              </label>
              <input 
                type="text" 
                className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800"
                placeholder="(00) 00000-0000"
                value={formData.telefone_principal}
                onChange={e => setFormData({...formData, telefone_principal: maskPhone(e.target.value)})}
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                E-mail Principal
              </label>
              <input 
                type="email" 
                className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800"
                placeholder="contato@empresa.com.br"
                value={formData.email_principal}
                onChange={e => setFormData({...formData, email_principal: e.target.value})}
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                Endereço Comercial
              </label>
              <textarea 
                className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none h-28 font-medium text-gray-800"
                placeholder="Rua, Número, Complemento, Cidade - UF"
                value={formData.endereco_comercial}
                onChange={e => setFormData({...formData, endereco_comercial: e.target.value})}
              />
            </div>
          </div>

          <div className="pt-8 border-t border-gray-100 flex flex-col sm:flex-row gap-4 items-center justify-between">
            <p className="text-[10px] text-gray-400 font-medium italic">
              * Campos obrigatórios para emissão de contratos.
            </p>
            <button 
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto flex items-center justify-center gap-3 px-12 py-4 bg-blue-600 text-white rounded-2xl font-black uppercase text-xs hover:bg-blue-700 transition-all shadow-xl shadow-blue-200 disabled:bg-gray-400 tracking-widest"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  Salvando...
                </span>
              ) : (
                <>
                  <Save size={18} /> Salvar Cliente
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
