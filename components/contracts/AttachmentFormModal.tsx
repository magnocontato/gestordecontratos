
import React, { useState } from 'react';
import { supabase } from '../../supabaseClient';
import { 
  X, 
  Save, 
  Loader2, 
  Plus, 
  Calendar, 
  Link as LinkIcon,
  FileText,
  Type
} from 'lucide-react';

interface AttachmentFormModalProps {
  contractId: string;
  onClose: () => void;
  onSuccess: () => void;
}

export const AttachmentFormModal: React.FC<AttachmentFormModalProps> = ({ contractId, onClose, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    data_inclusao: new Date().toISOString().split('T')[0],
    nome_documento: '',
    link_url: '',
    observacoes: ''
  });

  const handleNomeChange = (val: string) => {
    // Máscara: letras, números, espaços e transformar em CAIXA ALTA
    const masked = val.toUpperCase().replace(/[^A-Z0-9 ]/g, '');
    setFormData({ ...formData, nome_documento: masked });
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    
    const nomeTrimmed = formData.nome_documento.trim();
    const linkTrimmed = formData.link_url.trim();

    if (!nomeTrimmed || !linkTrimmed) {
      alert("Por favor, preencha o Nome e o Link do documento.");
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.from('attachments').insert({
        contract_id: contractId,
        nome_documento: nomeTrimmed,
        link_url: linkTrimmed,
        data_inclusao: formData.data_inclusao,
        observacoes: formData.observacoes,
        natureza: 'Anexo' // Valor padrão para manter compatibilidade
      });

      if (error) {
        console.error("Erro Supabase:", error);
        throw error;
      }
      
      onSuccess();
    } catch (error: any) {
      console.error("Erro ao salvar:", error);
      alert("Erro ao salvar anexo: " + (error.message || "Verifique sua conexão ou se a tabela existe no banco de dados."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[160] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-300">
      <div className="bg-white rounded-[2.5rem] shadow-2xl border border-gray-100 w-full max-w-2xl flex flex-col max-h-[90vh] overflow-hidden animate-in zoom-in duration-300">
        <form onSubmit={handleSave} className="flex flex-col h-full">
          {/* Header */}
          <div className="p-8 border-b border-gray-50 flex items-center justify-between bg-slate-50/50">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-blue-600 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-blue-200">
                <Plus size={24} />
              </div>
              <div>
                <h3 className="text-xl font-black text-gray-900 tracking-tight">Novo Anexo</h3>
                <p className="text-xs text-gray-400 font-bold uppercase tracking-widest">Gestão Documental</p>
              </div>
            </div>
            <button type="button" onClick={onClose} className="p-2 hover:bg-white rounded-full text-gray-400 transition-colors">
              <X size={20} />
            </button>
          </div>

          {/* Body */}
          <div className="p-8 overflow-y-auto space-y-6 flex-1">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest ml-1">Data de Inclusão *</label>
                <div className="relative">
                  <Calendar size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input 
                    required
                    type="date" 
                    className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800"
                    value={formData.data_inclusao}
                    onChange={e => setFormData({ ...formData, data_inclusao: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest ml-1">Nome do Documento *</label>
                <div className="relative">
                  <Type size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input 
                    required
                    type="text" 
                    maxLength={200}
                    placeholder="EX: TERMO DE REFERENCIA VERSAO FINAL"
                    className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-black text-gray-800"
                    value={formData.nome_documento}
                    onChange={e => handleNomeChange(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest ml-1">Link do Documento *</label>
                <div className="relative">
                  <LinkIcon size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input 
                    required
                    type="text" 
                    maxLength={200}
                    placeholder="http://"
                    className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-blue-600"
                    value={formData.link_url}
                    onChange={e => setFormData({ ...formData, link_url: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest ml-1">Justificativa / Observações</label>
                <textarea 
                  maxLength={1000}
                  className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium h-24 resize-none"
                  placeholder="Anotações sobre o anexo..."
                  value={formData.observacoes}
                  onChange={e => setFormData({ ...formData, observacoes: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="p-8 bg-slate-50 border-t border-gray-100 flex items-center justify-between">
            <button type="button" onClick={onClose} className="text-xs font-black uppercase text-gray-400 hover:text-gray-600 tracking-widest">Cancelar</button>
            <button 
              type="submit"
              disabled={loading}
              className="flex items-center gap-3 px-10 py-4 bg-blue-600 text-white rounded-2xl font-black uppercase text-xs hover:bg-blue-700 transition-all shadow-xl shadow-blue-200 disabled:bg-gray-400"
            >
              {loading ? <Loader2 className="animate-spin" size={18} /> : <><Save size={18} /> Salvar Anexo</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
