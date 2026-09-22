
import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { 
  Plus, 
  Phone, 
  Mail, 
  MapPin, 
  Building2, 
  Contact2,
  FileText,
  Edit3,
  ChevronRight,
  Trash2,
  AlertTriangle,
  Loader2
} from 'lucide-react';
import { Client, PermissionKey } from '../../types';
import { ClientEditModal } from './ClientEditModal';
import { ClientContactsModal } from './ClientContactsModal';

interface ClientListProps {
  onAddClick: () => void;
  onViewContracts: (clientId: string) => void;
  hasPermission: (key: PermissionKey) => boolean;
  checkPermission: (key: PermissionKey) => boolean;
}

export const ClientList: React.FC<ClientListProps> = ({ onAddClick, onViewContracts, hasPermission, checkPermission }) => {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [contactsClient, setContactsClient] = useState<Client | null>(null);
  const [deletingClient, setDeletingClient] = useState<Client | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    fetchClients();
  }, []);

  const fetchClients = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('clients')
      .select('*, client_contacts(*), contracts(id)')
      .order('razao_social');
    
    if (data) setClients(data);
    setLoading(false);
  };

  const formatCNPJ = (val: string) => {
    if (!val) return '';
    const digits = val.replace(/\D/g, '');
    if (digits.length !== 14) return val;
    return digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
  };

  const formatPhone = (val: string) => {
    if (!val) return '';
    const digits = val.replace(/\D/g, '');
    if (digits.length === 11) {
      return digits.replace(/^(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3");
    } else if (digits.length === 10) {
      return digits.replace(/^(\d{2})(\d{4})(\d{4})$/, "($1) $2-$3");
    }
    return val;
  };

  const handleDeleteClient = async () => {
    if (!deletingClient) return;
    if (!checkPermission('CLIENTES_DELETE')) return;

    setActionLoading(true);
    setDeleteError(null);

    try {
      // 1. Verificar se existem contratos
      const { count, error: countError } = await supabase
        .from('contracts')
        .select('*', { count: 'exact', head: true })
        .eq('client_id', deletingClient.id);

      if (countError) throw countError;

      if (count && count > 0) {
        setDeleteError(`Não é possível excluir este cliente pois existem ${count} contrato(s) vinculado(s). Exclua os contratos primeiro.`);
        setActionLoading(false);
        return;
      }

      // 2. Excluir cliente (os contatos serão excluídos por cascata se configurado no banco, 
      // mas aqui vamos garantir a limpeza se necessário ou apenas tentar a exclusão)
      const { error: deleteError } = await supabase
        .from('clients')
        .delete()
        .eq('id', deletingClient.id);

      if (deleteError) throw deleteError;

      setDeletingClient(null);
      fetchClients();
    } catch (err: any) {
      setDeleteError(err.message || "Erro ao excluir cliente.");
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Modal de Exclusão */}
      {deletingClient && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-[2.5rem] shadow-2xl p-8 max-w-md w-full animate-in zoom-in text-center">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${deleteError ? 'bg-amber-50 text-amber-500' : 'bg-red-50 text-red-500'}`}>
              {deleteError ? <AlertTriangle size={32} /> : <Trash2 size={32} />}
            </div>
            
            <h3 className="text-xl font-black text-gray-900 mb-2">
              {deleteError ? 'Atenção!' : 'Excluir Cliente?'}
            </h3>
            
            <p className="text-sm text-gray-500 font-medium mb-8 leading-relaxed">
              {deleteError ? (
                deleteError
              ) : (
                <>Deseja realmente excluir o cadastro de <span className="font-bold text-red-600">{deletingClient.razao_social}</span>? Esta ação não pode ser desfeita.</>
              )}
            </p>

            <div className="flex gap-4">
              {deleteError ? (
                <button 
                  onClick={() => {
                    setDeletingClient(null);
                    setDeleteError(null);
                  }} 
                  className="flex-1 py-4 bg-slate-100 rounded-2xl font-black text-[10px] uppercase tracking-widest text-slate-500"
                >
                  Entendido
                </button>
              ) : (
                <>
                  <button 
                    onClick={() => setDeletingClient(null)} 
                    className="flex-1 py-4 bg-slate-100 rounded-2xl font-black text-[10px] uppercase tracking-widest text-slate-500"
                    disabled={actionLoading}
                  >
                    Cancelar
                  </button>
                  <button 
                    onClick={handleDeleteClient} 
                    className="flex-1 py-4 bg-red-600 rounded-2xl font-black text-[10px] uppercase tracking-widest text-white shadow-xl shadow-red-100 flex items-center justify-center gap-2"
                    disabled={actionLoading}
                  >
                    {actionLoading ? <Loader2 className="animate-spin" size={16} /> : 'Confirmar Exclusão'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-800">Diretório de Clientes</h2>
          <p className="text-sm text-gray-500 font-medium italic">Gerencie sua base de parceiros comerciais.</p>
        </div>
        {hasPermission('CLIENTES_CREATE') && (
          <button 
            onClick={onAddClick}
            className="px-6 py-2.5 bg-blue-600 text-white rounded-xl flex items-center gap-2 text-xs font-black uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 active:scale-95"
          >
            <Plus size={16} /> Novo Cliente
          </button>
        )}
      </div>

      {loading ? (
        <div className="p-12 text-center text-gray-400 font-medium italic animate-pulse">Carregando diretório de clientes...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {clients.map(c => (
            <div key={c.id} className="bg-white p-6 rounded-[2rem] shadow-sm border border-gray-100 hover:border-blue-300 hover:shadow-xl hover:shadow-blue-50/50 transition-all duration-300 flex flex-col group">
              
              <div className="flex items-start justify-between mb-4">
                <div className="p-3 bg-slate-50 text-slate-400 rounded-2xl group-hover:bg-blue-600 group-hover:text-white transition-all duration-300 shadow-inner">
                  <Building2 size={24} />
                </div>
                <div className="px-3 py-1 bg-gray-50 rounded-full border border-gray-100">
                  <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Ativo</span>
                </div>
              </div>
              
              <div className="mb-6">
                <h3 className="font-black text-gray-900 text-lg leading-tight mb-1 group-hover:text-blue-700 transition-colors line-clamp-1">{c.razao_social}</h3>
                <p className="text-[10px] font-black text-blue-500/70 uppercase tracking-[0.2em]">
                  CNPJ: {formatCNPJ(c.cnpj_cpf)}
                </p>
              </div>

              <div className="space-y-3 text-sm text-gray-600 border-t border-gray-50 pt-5 mb-6">
                {c.telefone_principal && (
                  <div className="flex items-center gap-2 font-medium">
                    <Phone size={14} className="text-gray-300 shrink-0" />
                    <span className="text-gray-500">{formatPhone(c.telefone_principal)}</span>
                  </div>
                )}
                {c.email_principal && (
                  <div className="flex items-center gap-2 font-medium">
                    <Mail size={14} className="text-gray-300 shrink-0" />
                    <span className="truncate text-gray-500">{c.email_principal}</span>
                  </div>
                )}
                {c.endereco_comercial && (
                  <div className="flex items-start gap-2 font-medium">
                    <MapPin size={14} className="text-gray-300 mt-0.5 shrink-0" />
                    <span className="line-clamp-2 text-gray-400 text-xs leading-relaxed">{c.endereco_comercial}</span>
                  </div>
                )}
              </div>

              <div className="mt-auto pt-6 border-t border-gray-100 flex flex-col gap-1">
                {hasPermission('CONTATOS_VIEW') && (
                  <button 
                    onClick={() => setContactsClient(c)}
                    className="flex items-center justify-between w-full p-2.5 rounded-xl text-[10px] font-black text-gray-400 uppercase tracking-[0.15em] hover:bg-blue-50 hover:text-blue-600 transition-all group/btn"
                  >
                    <span className="flex items-center gap-3">
                      <Contact2 size={16} className="text-gray-300 group-hover/btn:text-blue-500" />
                      Contatos ({c.client_contacts?.length || 0})
                    </span>
                    <ChevronRight size={12} className="opacity-0 group-hover/btn:opacity-100 -translate-x-2 group-hover/btn:translate-x-0 transition-all" />
                  </button>
                )}

                {hasPermission('CONTRATOS_VIEW') && (
                  <button 
                    onClick={() => onViewContracts(c.id)}
                    className="flex items-center justify-between w-full p-2.5 rounded-xl text-[10px] font-black text-gray-400 uppercase tracking-[0.15em] hover:bg-blue-50 hover:text-blue-600 transition-all group/btn"
                  >
                    <span className="flex items-center gap-3">
                      <FileText size={16} className="text-gray-300 group-hover/btn:text-blue-500" />
                      Ver Contratos ({c.contracts?.length || 0})
                    </span>
                    <ChevronRight size={12} className="opacity-0 group-hover/btn:opacity-100 -translate-x-2 group-hover/btn:translate-x-0 transition-all" />
                  </button>
                )}

                {hasPermission('CLIENTES_EDIT') && (
                  <button 
                    onClick={() => setEditingClient(c)}
                    className="flex items-center justify-between w-full p-2.5 rounded-xl text-[10px] font-black text-gray-400 uppercase tracking-[0.15em] hover:bg-slate-50 hover:text-gray-900 transition-all group/btn"
                  >
                    <span className="flex items-center gap-3">
                      <Edit3 size={16} className="text-gray-300 group-hover/btn:text-slate-600" />
                      Editar Cadastro
                    </span>
                    <ChevronRight size={12} className="opacity-0 group-hover/btn:opacity-100 -translate-x-2 group-hover/btn:translate-x-0 transition-all" />
                  </button>
                )}

                {hasPermission('CLIENTES_DELETE') && (
                  <button 
                    onClick={() => {
                      setDeletingClient(c);
                      setDeleteError(null);
                    }}
                    className="flex items-center justify-between w-full p-2.5 rounded-xl text-[10px] font-black text-gray-400 uppercase tracking-[0.15em] hover:bg-red-50 hover:text-red-600 transition-all group/btn"
                  >
                    <span className="flex items-center gap-3">
                      <Trash2 size={16} className="text-gray-300 group-hover/btn:text-red-500" />
                      Excluir Cliente
                    </span>
                    <ChevronRight size={12} className="opacity-0 group-hover/btn:opacity-100 -translate-x-2 group-hover/btn:translate-x-0 transition-all" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {editingClient && (
        <ClientEditModal 
          client={editingClient} 
          onClose={() => setEditingClient(null)} 
          onSuccess={() => {
            setEditingClient(null);
            fetchClients();
          }} 
        />
      )}

      {contactsClient && (
        <ClientContactsModal
          client={contactsClient}
          onClose={() => setContactsClient(null)}
          onUpdate={fetchClients}
          hasPermission={hasPermission}
          checkPermission={checkPermission}
        />
      )}
    </div>
  );
};