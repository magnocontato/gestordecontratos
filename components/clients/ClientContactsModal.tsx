
import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { 
  Contact2, 
  Plus, 
  Trash2, 
  Edit2, 
  X, 
  Save, 
  Loader2, 
  AlertCircle,
  Mail,
  Phone,
  User,
  AlertTriangle
} from 'lucide-react';
import { Client, ClientContact, PermissionKey } from '../../types';

interface ClientContactsModalProps {
  client: Client;
  onClose: () => void;
  onUpdate: () => void;
  hasPermission: (key: PermissionKey) => boolean;
  checkPermission: (key: PermissionKey) => boolean;
}

export const ClientContactsModal: React.FC<ClientContactsModalProps> = ({ client, onClose, onUpdate, hasPermission, checkPermission }) => {
  const [contacts, setContacts] = useState<ClientContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Estados de controle de UI
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<Partial<ClientContact> | null>(null);
  const [contactToDelete, setContactToDelete] = useState<ClientContact | null>(null);

  useEffect(() => {
    fetchContacts();
  }, [client.id]);

  const fetchContacts = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('client_contacts')
      .select('*')
      .eq('client_id', client.id)
      .order('nome');
    
    if (data) setContacts(data);
    if (error) setError("Erro ao carregar contatos.");
    setLoading(false);
  };

  // Máscara dinâmica para Telefone (10 ou 11 dígitos)
  const maskPhone = (value: string) => {
    const digits = value.replace(/\D/g, '');
    if (digits.length <= 10) {
      return digits
        .replace(/^(\d{2})(\d)/, '($1) $2')
        .replace(/(\d{4})(\d)/, '$1-$2')
        .substring(0, 14);
    } else {
      return digits
        .replace(/^(\d{2})(\d)/, '($1) $2')
        .replace(/(\d{5})(\d)/, '$1-$2')
        .substring(0, 15);
    }
  };

  const unmask = (val: string) => val.replace(/\D/g, '');

  const handleOpenForm = (contact?: ClientContact) => {
    if (contact) {
      if (!checkPermission('CONTATOS_EDIT')) return;
      setEditingContact({
        ...contact,
        telefone: contact.telefone ? maskPhone(contact.telefone) : ''
      });
    } else {
      if (!checkPermission('CONTATOS_CREATE')) return;
      setEditingContact({
        client_id: client.id,
        nome: '',
        tipo: 'Administrativo',
        email: '',
        telefone: '',
        observacoes: ''
      });
    }
    setIsFormOpen(true);
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingContact?.nome) return;

    if (editingContact.id) {
      if (!checkPermission('CONTATOS_EDIT')) return;
    } else {
      if (!checkPermission('CONTATOS_CREATE')) return;
    }

    setSaving(true);
    setError(null);

    const payload = {
      ...editingContact,
      telefone: unmask(editingContact.telefone || '')
    };

    try {
      if (editingContact.id) {
        const { error } = await supabase
          .from('client_contacts')
          .update(payload)
          .eq('id', editingContact.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('client_contacts')
          .insert(payload);
        if (error) throw error;
      }
      
      setIsFormOpen(false);
      setEditingContact(null);
      fetchContacts();
      onUpdate();
    } catch (err: any) {
      setError(err.message || "Erro ao salvar contato.");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!contactToDelete) return;
    if (!checkPermission('CONTATOS_DELETE')) return;
    
    setSaving(true);
    try {
      const { error } = await supabase
        .from('client_contacts')
        .delete()
        .eq('id', contactToDelete.id);
      
      if (error) throw error;
      
      setContactToDelete(null);
      fetchContacts();
      onUpdate();
    } catch (err: any) {
      setError("Erro ao excluir contato: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const getTipoBadge = (tipo: string) => {
    const colors: Record<string, string> = {
      'Administrativo': 'bg-blue-100 text-blue-700',
      'Financeiro': 'bg-emerald-100 text-emerald-700',
      'Técnico': 'bg-indigo-100 text-indigo-700'
    };
    return colors[tipo] || 'bg-gray-100 text-gray-700';
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="bg-white w-full max-w-4xl rounded-3xl shadow-2xl border border-gray-100 overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in duration-300 relative">
        
        {/* Modal de Confirmação de Exclusão (Overlay Interno) */}
        {contactToDelete && (
          <div className="absolute inset-0 z-[120] bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-6 animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl p-8 max-w-sm w-full shadow-2xl border border-red-50 animate-in zoom-in duration-200">
              <div className="flex flex-col items-center text-center">
                <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mb-4">
                  <AlertTriangle size={32} />
                </div>
                <h3 className="text-lg font-black text-gray-900 mb-2">Confirmar Exclusão</h3>
                <p className="text-sm text-gray-500 font-medium mb-6">
                  Tem certeza que deseja apagar o contato <span className="text-gray-900 font-bold">"{contactToDelete.nome}"</span>? Esta ação não pode ser desfeita.
                </p>
                <div className="flex w-full gap-3">
                  <button 
                    onClick={() => setContactToDelete(null)}
                    disabled={saving}
                    className="flex-1 px-4 py-3 bg-slate-100 text-slate-600 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-slate-200 transition-all disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button 
                    onClick={confirmDelete}
                    disabled={saving}
                    className="flex-1 px-4 py-3 bg-red-600 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-red-700 transition-all shadow-lg shadow-red-100 flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {saving ? <Loader2 className="animate-spin" size={14} /> : 'Excluir'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Header */}
        <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-4">
            <div className="p-2.5 bg-blue-600 text-white rounded-xl shadow-lg shadow-blue-200">
              <Contact2 size={24} />
            </div>
            <div>
              <h2 className="text-xl font-black text-gray-900 tracking-tight leading-none mb-1">Contatos do Cliente</h2>
              <p className="text-xs text-gray-500 font-medium truncate max-w-[300px]">{client.razao_social}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
             {!isFormOpen && hasPermission('CONTATOS_CREATE') && (
               <button 
                onClick={() => handleOpenForm()}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-blue-700 transition-all"
               >
                 <Plus size={14} /> Novo Contato
               </button>
             )}
             <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full text-gray-400 transition-colors"><X size={20} /></button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-start gap-3 text-red-600 text-xs font-bold animate-in shake">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {isFormOpen ? (
            <div className="bg-slate-50 p-8 rounded-3xl border border-slate-100 animate-in slide-in-from-top-4 duration-300">
              <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest mb-6">
                {editingContact?.id ? 'Editar Contato' : 'Novo Contato'}
              </h3>
              <form onSubmit={handleSaveContact} className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Nome Completo</label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                    <input 
                      required
                      type="text" 
                      className="w-full pl-11 pr-4 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800"
                      value={editingContact?.nome}
                      onChange={e => setEditingContact({...editingContact, nome: e.target.value})}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Tipo de Contato</label>
                  <select 
                    className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800 appearance-none"
                    value={editingContact?.tipo}
                    onChange={e => setEditingContact({...editingContact, tipo: e.target.value as any})}
                  >
                    <option value="Administrativo">Administrativo</option>
                    <option value="Financeiro">Financeiro</option>
                    <option value="Técnico">Técnico</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">E-mail</label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                    <input 
                      type="email" 
                      className="w-full pl-11 pr-4 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800"
                      value={editingContact?.email}
                      onChange={e => setEditingContact({...editingContact, email: e.target.value})}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Telefone</label>
                  <div className="relative">
                    <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                    <input 
                      type="text" 
                      className="w-full pl-11 pr-4 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800"
                      placeholder="(00) 00000-0000"
                      value={editingContact?.telefone}
                      onChange={e => setEditingContact({...editingContact, telefone: maskPhone(e.target.value)})}
                    />
                  </div>
                </div>

                <div className="md:col-span-2 flex items-center justify-end gap-3 pt-4 border-t border-slate-200 mt-2">
                  <button 
                    type="button" 
                    onClick={() => { setIsFormOpen(false); setEditingContact(null); }}
                    className="px-6 py-3 text-xs font-black uppercase text-gray-400 hover:text-gray-600 tracking-widest"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="submit"
                    disabled={saving}
                    className="flex items-center gap-2 px-8 py-3 bg-blue-600 text-white rounded-xl font-black uppercase text-xs hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 disabled:bg-gray-400"
                  >
                    {saving ? <Loader2 className="animate-spin" size={16} /> : <><Save size={16} /> Salvar Contato</>}
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div className="space-y-4">
              {loading ? (
                <div className="p-12 text-center text-gray-400 font-medium italic">Carregando contatos...</div>
              ) : contacts.length === 0 ? (
                <div className="p-12 text-center text-gray-400 font-medium italic bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  Nenhum contato cadastrado para este cliente.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {contacts.map(contact => (
                    <div key={contact.id} className="p-5 bg-white border border-gray-100 rounded-2xl shadow-sm hover:shadow-md hover:border-blue-100 transition-all flex flex-col group">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-slate-50 text-slate-400 flex items-center justify-center group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors">
                            <User size={20} />
                          </div>
                          <div>
                            <p className="font-black text-gray-900 leading-none mb-1">{contact.nome}</p>
                            <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-widest ${getTipoBadge(contact.tipo)}`}>
                              {contact.tipo}
                            </span>
                          </div>
                        </div>
                        <div className="flex gap-1">
                          {hasPermission('CONTATOS_EDIT') && (
                            <button 
                              onClick={() => handleOpenForm(contact)}
                              className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                              title="Editar"
                            >
                              <Edit2 size={16} />
                            </button>
                          )}
                          {hasPermission('CONTATOS_DELETE') && (
                            <button 
                              onClick={() => setContactToDelete(contact)}
                              className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              title="Excluir"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </div>
                      
                      <div className="mt-auto pt-3 border-t border-gray-50 flex flex-col gap-1.5 text-xs text-gray-500 font-medium">
                        <div className="flex items-center gap-2">
                          <Phone size={14} className="text-gray-300" />
                          <span>{contact.telefone ? maskPhone(contact.telefone) : 'Não informado'}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Mail size={14} className="text-gray-300" />
                          <span className="truncate">{contact.email || 'Não informado'}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="p-6 bg-slate-50 border-t border-gray-100 text-right">
           <p className="text-[10px] text-gray-400 font-medium italic">
             Total de {contacts.length} contato(s) registrado(s).
           </p>
        </div>
      </div>
    </div>
  );
};
