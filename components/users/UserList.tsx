
import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { 
  UserPlus, 
  Mail, 
  IdCard, 
  UserCircle,
  Edit3,
  Trash2,
  Key,
  Loader2,
  X,
  Lock,
  Send,
  ExternalLink,
  Settings,
  CheckCircle2
} from 'lucide-react';
import { Profile, UserRole, PermissionKey } from '../../types';

interface UserListProps {
  onAddClick: () => void;
  hasPermission: (key: PermissionKey) => boolean;
  checkPermission: (key: PermissionKey) => boolean;
}

export const UserList: React.FC<UserListProps> = ({ onAddClick, hasPermission, checkPermission }) => {
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Estados para Modais de Ação
  const [editingUser, setEditingUser] = useState<Profile | null>(null);
  const [deletingUser, setDeletingUser] = useState<Profile | null>(null);
  const [resetPassUser, setResetPassUser] = useState<Profile | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .order('nome');
    
    if (data) setUsers(data);
    setLoading(false);
  };

  const handleSendResetEmail = async () => {
    if (!resetPassUser) return;
    if (!checkPermission('USUARIOS_PASSWORD')) return;
    setActionLoading(true);
    try {
      const response = await fetch('/api/admin/reset-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: resetPassUser.id,
          email: resetPassUser.email
        }),
      });

      let result;
      const contentType = response.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        result = await response.json();
      } else {
        const text = await response.text();
        throw new Error(text || `Erro do servidor (${response.status})`);
      }
      
      if (!response.ok) throw new Error(result.error || 'Erro ao resetar senha');
      
      setResetSuccess(true);
      setTimeout(() => {
        setResetSuccess(false);
        setResetPassUser(null);
      }, 3000);
    } catch (e: any) {
      alert("Erro ao resetar senha: " + e.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deletingUser) return;
    if (!checkPermission('USUARIOS_DELETE')) return;
    setActionLoading(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .delete()
        .eq('id', deletingUser.id);
      
      if (error) throw error;
      setDeletingUser(null);
      fetchUsers();
    } catch (e: any) {
      alert("Erro ao excluir perfil: " + e.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    if (!checkPermission('USUARIOS_EDIT')) return;
    setActionLoading(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          nome: editingUser.nome,
          matricula: editingUser.matricula,
          role: editingUser.role
        })
        .eq('id', editingUser.id);
      
      if (error) throw error;
      setEditingUser(null);
      fetchUsers();
    } catch (e: any) {
      alert("Erro ao atualizar: " + e.message);
    } finally {
      setActionLoading(false);
    }
  };

  const getRoleBadgeColor = (role: UserRole) => {
    switch (role) {
      case 'Diretoria': return 'bg-indigo-100 text-indigo-700 border-indigo-200';
      case 'Gerência': return 'bg-purple-100 text-purple-700 border-purple-200';
      case 'Financeiro': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case 'Administrativo': return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'Técnico': return 'bg-slate-100 text-slate-700 border-slate-200';
      case 'Sistema': return 'bg-rose-100 text-rose-700 border-rose-200';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      
      {/* Modal Editar Usuário */}
      {editingUser && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-[2.5rem] shadow-2xl p-8 max-w-md w-full animate-in zoom-in">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-lg font-black text-gray-900 uppercase tracking-widest">Editar Colaborador</h3>
              <button onClick={() => setEditingUser(null)}><X size={20} className="text-gray-400" /></button>
            </div>
            <form onSubmit={handleUpdateUser} className="space-y-5">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Nome Completo</label>
                <input 
                  type="text" 
                  className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800"
                  value={editingUser.nome}
                  onChange={e => setEditingUser({...editingUser, nome: e.target.value})}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Matrícula</label>
                <input 
                  type="text" 
                  className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800"
                  value={editingUser.matricula || ''}
                  onChange={e => setEditingUser({...editingUser, matricula: e.target.value})}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Nível de Acesso</label>
                <select 
                  className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800"
                  value={editingUser.role}
                  onChange={e => setEditingUser({...editingUser, role: e.target.value as UserRole})}
                >
                  <option value="Diretoria">Diretoria</option>
                  <option value="Gerência">Gerência</option>
                  <option value="Financeiro">Financeiro</option>
                  <option value="Administrativo">Administrativo</option>
                  <option value="Técnico">Técnico</option>
                  <option value="Sistema">Sistema</option>
                </select>
              </div>
              <button 
                type="submit"
                disabled={actionLoading}
                className="w-full py-4 bg-blue-600 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-xl shadow-blue-100 flex items-center justify-center gap-2"
              >
                {actionLoading ? <Loader2 className="animate-spin" size={16} /> : 'Salvar Alterações'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Excluir Perfil */}
      {deletingUser && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-[2.5rem] shadow-2xl p-8 max-w-md w-full animate-in zoom-in text-center">
            <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
              <Trash2 size={32} />
            </div>
            <h3 className="text-xl font-black text-gray-900 mb-2">Excluir Perfil?</h3>
            <p className="text-sm text-gray-500 font-medium mb-8">
              O acesso de <span className="font-bold text-red-600">{deletingUser.nome}</span> será revogado deste portal.
            </p>
            <div className="flex gap-4">
              <button onClick={() => setDeletingUser(null)} className="flex-1 py-4 bg-slate-100 rounded-2xl font-black text-[10px] uppercase tracking-widest text-slate-500">Cancelar</button>
              <button onClick={handleDeleteUser} className="flex-1 py-4 bg-red-600 rounded-2xl font-black text-[10px] uppercase tracking-widest text-white shadow-xl shadow-red-100">Excluir</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Gerenciar Senha (ATUALIZADO) */}
      {resetPassUser && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-[2.5rem] shadow-2xl p-8 max-w-md w-full animate-in zoom-in">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-lg font-black text-gray-900 uppercase tracking-widest">Gestão de Senha</h3>
              <button onClick={() => { setResetPassUser(null); setResetSuccess(false); }}><X size={20} className="text-gray-400" /></button>
            </div>

            {resetSuccess ? (
              <div className="py-8 text-center animate-in zoom-in">
                <div className="w-16 h-16 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 size={32} />
                </div>
                <h4 className="font-black text-gray-900 mb-1 tracking-tight">E-mail Enviado!</h4>
                <p className="text-xs text-gray-500 font-medium">Instruções enviadas para <br/><span className="font-bold text-emerald-600">{resetPassUser.email}</span></p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="p-5 bg-blue-50 rounded-2xl border border-blue-100 text-[11px] text-blue-700 font-medium leading-relaxed">
                  <div className="flex items-center gap-2 mb-2">
                    <Send size={14} className="text-blue-600" />
                    <span className="font-black uppercase tracking-widest">Redefinição Direta</span>
                  </div>
                  Ao confirmar, a senha do colaborador será alterada imediatamente para o padrão <span className="font-black text-blue-700">123456</span>. Além disso, um e-mail de recuperação será enviado para que ele possa definir sua própria senha privada.
                </div>

                <button 
                  onClick={handleSendResetEmail}
                  disabled={actionLoading}
                  className="w-full py-4 bg-blue-600 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-xl shadow-blue-100 flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
                >
                  {actionLoading ? <Loader2 className="animate-spin" size={16} /> : 'Disparar E-mail de Recuperação'}
                </button>

                <div className="pt-6 border-t border-gray-100">
                  <h4 className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                    <Settings size={12} /> Alteração Manual (Painel Admin)
                  </h4>
                  <p className="text-[10px] text-gray-500 leading-relaxed mb-4 font-medium">
                    Se precisar forçar uma senha agora, acesse o <b>Console Supabase</b> {' > '} <b>Authentication</b> {' > '} <b>Users</b> e clique nos três pontos (<b>...</b>) ao lado do usuário para resetar.
                  </p>
                  <a 
                    href="https://supabase.com/dashboard/project/_/auth/users" 
                    target="_blank" 
                    rel="noreferrer"
                    className="flex items-center justify-center gap-2 w-full py-3 bg-slate-100 text-slate-600 rounded-xl font-black text-[9px] uppercase tracking-widest hover:bg-slate-200 transition-all"
                  >
                    Abrir Gerenciador de Contas <ExternalLink size={12} />
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-800">Usuários Cadastrados</h2>
          <p className="text-sm text-gray-500 font-medium">Gerencie os usuários e seus níveis de permissão.</p>
        </div>
        <button 
          onClick={onAddClick}
          className="px-6 py-3 bg-blue-600 text-white rounded-2xl flex items-center gap-2 text-[10px] font-black uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 active:scale-95"
        >
          <UserPlus size={16} /> Novo Usuário
        </button>
      </div>

      <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="p-20 flex flex-col items-center justify-center text-gray-400 gap-4">
            <Loader2 className="animate-spin text-blue-600" size={32} />
            <span className="font-bold uppercase text-[10px] tracking-widest">Sincronizando Perfis...</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-gray-50/50 text-[10px] font-black text-gray-400 uppercase tracking-widest">
                <tr>
                  <th className="px-6 py-6">Colaborador</th>
                  <th className="px-6 py-6">Matrícula</th>
                  <th className="px-6 py-6">E-MAIL</th>
                  <th className="px-6 py-6">Nível de Acesso</th>
                  <th className="px-6 py-6 text-right">AÇÕES</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {users.map((user) => (
                  <tr key={user.id} className="hover:bg-blue-50/20 transition-colors">
                    <td className="px-6 py-5">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-slate-50 text-slate-300 flex items-center justify-center transition-all">
                          <UserCircle size={24} />
                        </div>
                        <span className="font-black text-gray-900">{user.nome}</span>
                      </div>
                    </td>
                    <td className="px-6 py-5 text-sm font-bold text-gray-600">
                      <div className="flex items-center gap-2">
                        <IdCard size={14} className="text-gray-300" />
                        {user.matricula || '---'}
                      </div>
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex items-center gap-2 text-gray-800 font-bold text-xs">
                        <Mail size={12} className="text-blue-400" /> {user.email}
                      </div>
                    </td>
                    <td className="px-6 py-5">
                      <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest border ${getRoleBadgeColor(user.role)}`}>
                        {user.role}
                      </span>
                    </td>
                    <td className="px-6 py-5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {hasPermission('USUARIOS_PASSWORD') && (
                          <button 
                            onClick={() => { setResetPassUser(user); setResetSuccess(false); }}
                            title="Resetar Senha"
                            className="p-2.5 bg-slate-50 hover:bg-white hover:text-orange-600 rounded-xl text-gray-400 transition-all border border-gray-100 shadow-sm"
                          >
                            <Key size={18} />
                          </button>
                        )}
                        {hasPermission('USUARIOS_EDIT') && (
                          <button 
                            onClick={() => setEditingUser(user)}
                            title="Editar Perfil"
                            className="p-2.5 bg-slate-50 hover:bg-white hover:text-blue-600 rounded-xl text-gray-400 transition-all border border-gray-100 shadow-sm"
                          >
                            <Edit3 size={18} />
                          </button>
                        )}
                        {hasPermission('USUARIOS_DELETE') && (
                          <button 
                            onClick={() => setDeletingUser(user)}
                            title="Excluir Acesso"
                            className="p-2.5 bg-slate-50 hover:bg-white hover:text-red-600 rounded-xl text-gray-400 transition-all border border-gray-100 shadow-sm"
                          >
                            <Trash2 size={18} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {users.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-20 text-center flex flex-col items-center gap-4">
                       <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center text-slate-300">
                         <Mail size={32} />
                       </div>
                       <p className="text-gray-400 font-medium italic">Nenhum colaborador registrado no sistema.</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
