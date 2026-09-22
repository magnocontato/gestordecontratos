
import React, { useState } from 'react';
import { supabase } from '../../supabaseClient';
import { 
  X, 
  Save, 
  Loader2, 
  Calendar, 
  DollarSign, 
  FileText, 
  Link as LinkIcon,
  Hash,
  Type,
  // Added Plus import to fix "Cannot find name 'Plus'" error
  Plus
} from 'lucide-react';

interface AddendumFormModalProps {
  contractId: string;
  addendum?: any; // Adicionado para suporte a edição
  onClose: () => void;
  onSuccess: () => void;
}

export const AddendumFormModal: React.FC<AddendumFormModalProps> = ({ contractId, addendum, onClose, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    data_aditivo: addendum?.data_aditivo || new Date().toISOString().split('T')[0],
    referencia: addendum?.referencia || '',
    nome_documento: addendum?.nome_documento || '',
    pdf_url: addendum?.pdf_url || '',
    tipo_aditivo: (addendum?.tipo_aditivo || 'VIGÊNCIA') as 'VIGÊNCIA' | 'REAJUSTE' | 'RESCISÃO',
    nova_vigencia: addendum?.nova_vigencia || '',
    valor_aditivo: addendum?.valor_aditivo ? addendum.valor_aditivo.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0,00',
    data_rescisao: addendum?.data_rescisao || '',
    observacoes: addendum?.observacoes || ''
  });

  const handleIdChange = (val: string) => {
    // Máscara: letras, números, /, - e transformar em CAIXA ALTA
    const masked = val.toUpperCase().replace(/[^A-Z0-9/-]/g, '');
    setFormData({ ...formData, referencia: masked });
  };

  const handleNomeChange = (val: string) => {
    // Máscara: letras, números, espaços e transformar em CAIXA ALTA
    const masked = val.toUpperCase().replace(/[^A-Z0-9 ]/g, '');
    setFormData({ ...formData, nome_documento: masked });
  };

  const handleCurrencyChange = (val: string) => {
    const isNegative = val.includes('-');
    const cleanValue = val.replace(/\D/g, '');
    if (!cleanValue) return setFormData({ ...formData, valor_aditivo: '0,00' });
    
    const numberValue = (Number(cleanValue) / 100).toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    
    setFormData({ ...formData, valor_aditivo: (isNegative ? '-' : '') + numberValue });
  };

  const parseCurrency = (val: string) => {
    const clean = val.replace(/\./g, '').replace(',', '.');
    return parseFloat(clean) || 0;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    setLoading(true);

    try {
      const payload: any = {
        contract_id: contractId,
        data_aditivo: formData.data_aditivo,
        referencia: formData.referencia,
        nome_documento: formData.nome_documento,
        pdf_url: formData.pdf_url,
        tipo_aditivo: formData.tipo_aditivo,
        observacoes: formData.observacoes
      };

      if (formData.tipo_aditivo === 'VIGÊNCIA') payload.nova_vigencia = formData.nova_vigencia;
      if (formData.tipo_aditivo === 'REAJUSTE') payload.valor_aditivo = parseCurrency(formData.valor_aditivo);
      if (formData.tipo_aditivo === 'RESCISÃO') payload.data_rescisao = formData.data_rescisao;

      if (addendum) {
        const { error } = await supabase.from('addendums').update(payload).eq('id', addendum.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('addendums').insert(payload);
        if (error) throw error;
      }

      onSuccess();
    } catch (error: any) {
      alert("Erro ao salvar aditivo: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-300">
      <div className="bg-white rounded-[2.5rem] shadow-2xl border border-gray-100 w-full max-w-2xl flex flex-col max-h-[90vh] overflow-hidden animate-in zoom-in duration-300">
        <form onSubmit={handleSave} className="flex flex-col h-full">
          <div className="p-8 border-b border-gray-50 flex items-center justify-between bg-slate-50/50">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-blue-600 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-blue-200">
                {addendum ? <Type size={24} /> : <Plus size={24} />}
              </div>
              <div>
                <h3 className="text-xl font-black text-gray-900 tracking-tight">
                  {addendum ? 'Editar Aditivo' : 'Novo Aditivo'}
                </h3>
                <p className="text-xs text-gray-400 font-bold uppercase tracking-widest">Formalização contratual</p>
              </div>
            </div>
            <button type="button" onClick={onClose} className="p-2 hover:bg-white rounded-full text-gray-400 transition-colors">
              <X size={20} />
            </button>
          </div>

          <div className="p-8 overflow-y-auto space-y-6 flex-1">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Row 1: Tipo do Aditivo */}
              <div className="space-y-1 md:col-span-2">
                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest ml-1">Tipo do Aditivo *</label>
                <div className="grid grid-cols-3 gap-3">
                  {['VIGÊNCIA', 'REAJUSTE', 'RESCISÃO'].map(type => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setFormData({ ...formData, tipo_aditivo: type as any })}
                      className={`p-3 rounded-xl border font-black text-[10px] uppercase tracking-widest transition-all ${
                        formData.tipo_aditivo === type 
                        ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-100' 
                        : 'bg-white border-slate-100 text-slate-400 hover:bg-slate-50'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              {/* Row 2: ID, Data Aditivo, and Dynamic Date Field */}
              <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest ml-1">ID / Referência *</label>
                  <input 
                    required
                    type="text" 
                    placeholder="EX: AD-001/2024"
                    className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-black text-gray-800"
                    value={formData.referencia}
                    onChange={e => handleIdChange(e.target.value)}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest ml-1">Data do Aditivo *</label>
                  <input 
                    required
                    type="date" 
                    className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold"
                    value={formData.data_aditivo}
                    onChange={e => setFormData({ ...formData, data_aditivo: e.target.value })}
                  />
                </div>

                {/* Campos Condicionais de Data */}
                {formData.tipo_aditivo === 'VIGÊNCIA' && (
                  <div className="space-y-1 animate-in slide-in-from-top-2">
                    <label className="text-[10px] font-black text-orange-600 uppercase tracking-widest ml-1">Nova Data Fim *</label>
                    <input 
                      required
                      type="date" 
                      className="w-full p-4 bg-orange-50/30 border border-orange-100 rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none font-bold"
                      value={formData.nova_vigencia}
                      onChange={e => setFormData({ ...formData, nova_vigencia: e.target.value })}
                    />
                  </div>
                )}

                {formData.tipo_aditivo === 'RESCISÃO' && (
                  <div className="space-y-1 animate-in slide-in-from-top-2">
                    <label className="text-[10px] font-black text-red-600 uppercase tracking-widest ml-1">Data da Rescisão *</label>
                    <input 
                      required
                      type="date" 
                      className="w-full p-4 bg-red-50/30 border border-red-100 rounded-2xl focus:ring-2 focus:ring-red-500 outline-none font-bold"
                      value={formData.data_rescisao}
                      onChange={e => setFormData({ ...formData, data_rescisao: e.target.value })}
                    />
                  </div>
                )}

                {formData.tipo_aditivo === 'REAJUSTE' && (
                  <div className="flex items-center">
                    <p className="text-[9px] font-bold text-emerald-600 bg-emerald-50 p-3 rounded-xl border border-emerald-100 italic leading-tight">
                      Apenas informativo.
                    </p>
                  </div>
                )}
              </div>

              {/* Row 3: Nome do Documento and Link do Documento */}
              <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest ml-1">Nome do Documento *</label>
                  <input 
                    required
                    type="text" 
                    placeholder="EX: PRIMEIRO TERMO ADITIVO"
                    className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-black text-gray-800"
                    value={formData.nome_documento}
                    onChange={e => handleNomeChange(e.target.value)}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest ml-1">Link do Documento *</label>
                  <div className="relative">
                    <LinkIcon size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input 
                      required
                      type="text" 
                      placeholder="http://"
                      className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-blue-600"
                      value={formData.pdf_url}
                      onChange={e => setFormData({ ...formData, pdf_url: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest ml-1">Justificativa / Observações</label>
                <textarea 
                  className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium h-24"
                  placeholder="Detalhes sobre a necessidade deste aditivo..."
                  value={formData.observacoes}
                  onChange={e => setFormData({ ...formData, observacoes: e.target.value })}
                />
              </div>
            </div>
          </div>

        <div className="p-8 bg-slate-50 border-t border-gray-100 flex items-center justify-between">
          <button type="button" onClick={onClose} className="text-xs font-black uppercase text-gray-400 hover:text-gray-600 tracking-widest">Cancelar</button>
          <button 
            type="submit"
            disabled={loading}
            className="flex items-center gap-3 px-10 py-4 bg-blue-600 text-white rounded-2xl font-black uppercase text-xs hover:bg-blue-700 transition-all shadow-xl shadow-blue-200 disabled:bg-gray-400"
          >
            {loading ? <Loader2 className="animate-spin" size={18} /> : <><Save size={18} /> Salvar Aditivo</>}
          </button>
        </div>
      </form>
    </div>
  </div>
  );
};
