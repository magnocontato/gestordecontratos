
import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { 
  Shield, 
  Users, 
  Handshake, 
  FileText, 
  CheckSquare, 
  Square, 
  Save, 
  Loader2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  LayoutDashboard,
  Bell,
  Briefcase,
  BarChart3
} from 'lucide-react';
import { UserRole, PermissionKey } from '../../types';

interface PermissionGroup {
  id: string;
  label: string;
  icon: any;
  permissions: { key: PermissionKey; label: string }[];
  subGroups?: { id: string; label: string; permissions: { key: PermissionKey; label: string }[] }[];
}

const PERMISSION_STRUCTURE: PermissionGroup[] = [
  {
    id: 'dashboard',
    label: 'DASHBOARD',
    icon: LayoutDashboard,
    permissions: [
      { key: 'DASHBOARD_VIEW', label: 'Visualizar o Dashboard' },
    ]
  },
  {
    id: 'usuarios',
    label: 'USUÁRIOS',
    icon: Users,
    permissions: [
      { key: 'USUARIOS_SCREEN', label: 'Visualizar Tela de Usuários' },
      { key: 'USUARIOS_VIEW', label: 'Visualizar Informações dos Usuários' },
      { key: 'USUARIOS_CREATE', label: 'Inserir Novo Usuário' },
      { key: 'USUARIOS_EDIT', label: 'Editar Perfil dos Usuários' },
      { key: 'USUARIOS_DELETE', label: 'Excluir Usuários' },
      { key: 'USUARIOS_PASSWORD', label: 'Gerenciar Senhas' },
    ]
  },
  {
    id: 'clientes',
    label: 'CLIENTES',
    icon: Handshake,
    permissions: [
      { key: 'CLIENTES_SCREEN', label: 'Visualizar Tela de Clientes' },
      { key: 'CLIENTES_VIEW', label: 'Visualizar Informações dos Clientes' },
      { key: 'CLIENTES_CREATE', label: 'Inserir Novo Cliente' },
      { key: 'CLIENTES_EDIT', label: 'Editar Informações dos Clientes' },
      { key: 'CLIENTES_DELETE', label: 'Excluir Clientes' },
    ],
    subGroups: [
      {
        id: 'contatos_cliente',
        label: 'Contatos do Cliente',
        permissions: [
          { key: 'CONTATOS_VIEW', label: 'Visualizar Contatos dos Clientes' },
          { key: 'CONTATOS_CREATE', label: 'Inserir Novos Contatos dos Clientes' },
          { key: 'CONTATOS_EDIT', label: 'Editar Contatos dos Clientes' },
          { key: 'CONTATOS_DELETE', label: 'Excluir Contatos dos Clientes' },
        ]
      }
    ]
  },
  {
    id: 'contratos',
    label: 'CONTRATOS',
    icon: FileText,
    permissions: [
      { key: 'CONTRATOS_SCREEN', label: 'Visualizar Tela de Contratos' },
      { key: 'CONTRATOS_VIEW', label: 'Visualizar Dados dos Contratos' },
      { key: 'CONTRATOS_CREATE', label: 'Inserir Novos Contratos' },
      { key: 'CONTRATOS_EDIT', label: 'Editar Informações dos Contratos' },
      { key: 'CONTRATOS_DELETE', label: 'Excluir Contratos' },
    ],
    subGroups: [
      {
        id: 'itens_contrato',
        label: 'Itens do Contrato',
        permissions: [
          { key: 'ITENS_VIEW', label: 'Visualizar Itens do Contrato' },
          { key: 'ITENS_CREATE', label: 'Inserir Novos Itens no Contrato' },
          { key: 'ITENS_DELETE', label: 'Excluir Itens do Contrato' },
        ]
      },
      {
        id: 'aditivos',
        label: 'Aditivos',
        permissions: [
          { key: 'ADITIVOS_VIEW', label: 'Visualizar Informações dos Aditivos' },
          { key: 'ADITIVOS_CREATE', label: 'Inserir Novo Aditivo' },
          { key: 'ADITIVOS_EDIT', label: 'Editar Aditivo' },
          { key: 'ADITIVOS_DELETE', label: 'Excluir Aditivos' },
        ]
      },
      {
        id: 'anexos',
        label: 'Anexos',
        permissions: [
          { key: 'ANEXOS_VIEW', label: 'Visualizar Informações dos Anexos' },
          { key: 'ANEXOS_CREATE', label: 'Inserir Novo Anexo' },
          { key: 'ANEXOS_DELETE', label: 'Excluir Anexos' },
        ]
      }
    ]
  },
  {
    id: 'seguranca',
    label: 'SEGURANÇA',
    icon: Shield,
    permissions: [
      { key: 'SEGURANCA_SCREEN', label: 'Visualizar Tela de Segurança' },
    ]
  },
  {
    id: 'projetos',
    label: 'PROJETOS (BMMs)',
    icon: Briefcase,
    permissions: [
      { key: 'PROJETOS_SCREEN', label: 'Visualizar Módulo de BMMs' },
      { key: 'PROJETOS_VIEW', label: 'Consultar Detalhes dos BMMs' },
      { key: 'PROJETOS_CREATE', label: 'Abrir Novos BMMs' },
      { key: 'PROJETOS_EDIT', label: 'Editar BMMs Existentes' },
      { key: 'PROJETOS_DELETE', label: 'Excluir BMMs' },
    ]
  },
  {
    id: 'relatorios',
    label: 'RELATÓRIOS',
    icon: BarChart3,
    permissions: [
      { key: 'RELATORIOS_SCREEN', label: 'Visualizar Módulo de Relatórios' },
      { key: 'RELATORIOS_FATURAMENTO_VIEW', label: 'Consultar Relatório de Faturamento' },
    ]
  },
  {
    id: 'faturamento',
    label: 'FATURAMENTO',
    icon: FileText,
    permissions: [
      { key: 'FATURAMENTO_SCREEN', label: 'Visualizar Módulo de Faturamento' },
      { key: 'FATURAMENTO_VIEW', label: 'Consultar NF e Status' },
      { key: 'FATURAMENTO_NF_MANAGE', label: 'Gerenciar Emissão/Vincular NFs' },
      { key: 'FATURAMENTO_STATUS_CHANGE', label: 'Alterar Status do Faturamento' },
    ]
  },
  {
    id: 'notificador',
    label: 'NOTIFICADOR',
    icon: Bell,
    permissions: [
      { key: 'NOTIFICACOES_SCREEN', label: 'Acesso Geral ao Notificador' },
    ],
    subGroups: [
      {
        id: 'notif_faturamento',
        label: 'Alertas de Faturamento',
        permissions: [
          { key: 'NOTIFICACOES_FATURAMENTO_VIEW', label: 'Visualizar Alertas de Faturamento' },
          { key: 'NOTIFICACOES_FATURAMENTO_CREATE', label: 'CRIAR NOVO NOTIFICADOR (Faturamento)' },
          { key: 'NOTIFICACOES_FATURAMENTO_EDIT', label: 'EDITAR NOTIFICADOR (Faturamento)' },
          { key: 'NOTIFICACOES_FATURAMENTO_DELETE', label: 'EXCLUIR NOTIFICADOR (Faturamento)' },
        ]
      },
      {
        id: 'notif_vencimentos',
        label: 'Alertas de Vencimentos',
        permissions: [
          { key: 'NOTIFICACOES_VENCIMENTOS_VIEW', label: 'Visualizar Alertas de Vencimentos' },
          { key: 'NOTIFICACOES_VENCIMENTOS_CREATE', label: 'CRIAR NOVO NOTIFICADOR (Vencimentos)' },
          { key: 'NOTIFICACOES_VENCIMENTOS_EDIT', label: 'EDITAR NOTIFICADOR (Vencimentos)' },
          { key: 'NOTIFICACOES_VENCIMENTOS_DELETE', label: 'EXCLUIR NOTIFICADOR (Vencimentos)' },
        ]
      }
    ]
  }
];

const ROLES: UserRole[] = ['Diretoria', 'Gerência', 'Financeiro', 'Administrativo', 'Técnico', 'Sistema'];

export const SecurityManager: React.FC = () => {
  const [selectedRole, setSelectedRole] = useState<UserRole>(ROLES[0]);
  const [selectedPermissions, setSelectedPermissions] = useState<Set<PermissionKey>>(new Set());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set(['dashboard', 'usuarios', 'clientes', 'contratos', 'seguranca']));

  useEffect(() => {
    fetchPermissions();
  }, [selectedRole]);

  const fetchPermissions = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('role_permissions')
        .select('permission_key')
        .eq('role', selectedRole);

      if (error) throw error;

      const keys = new Set<PermissionKey>(data.map(item => item.permission_key as PermissionKey));
      setSelectedPermissions(keys);
    } catch (err) {
      console.error('Erro ao buscar permissões:', err);
    } finally {
      setLoading(false);
    }
  };

  const togglePermission = (key: PermissionKey) => {
    const newSet = new Set(selectedPermissions);
    if (newSet.has(key)) {
      newSet.delete(key);
    } else {
      newSet.add(key);
    }
    setSelectedPermissions(newSet);
  };

  const toggleGroup = (groupId: string, permissions: PermissionKey[]) => {
    const newSet = new Set(selectedPermissions);
    const allSelected = permissions.every(p => newSet.has(p));

    if (allSelected) {
      permissions.forEach(p => newSet.delete(p));
    } else {
      permissions.forEach(p => newSet.add(p));
    }
    setSelectedPermissions(newSet);
  };

  const toggleExpand = (groupId: string) => {
    const newSet = new Set(expandedGroups);
    if (newSet.has(groupId)) {
      newSet.delete(groupId);
    } else {
      newSet.add(groupId);
    }
    setExpandedGroups(newSet);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      // Deletar permissões atuais do role
      const { error: deleteError } = await supabase
        .from('role_permissions')
        .delete()
        .eq('role', selectedRole);

      if (deleteError) throw deleteError;

      // Inserir novas permissões
      if (selectedPermissions.size > 0) {
        const insertData = Array.from(selectedPermissions).map(key => ({
          role: selectedRole,
          permission_key: key
        }));

        const { error: insertError } = await supabase
          .from('role_permissions')
          .insert(insertData);

        if (insertError) throw insertError;
      }

      alert('Atributos do perfil salvos com sucesso!');
    } catch (err) {
      console.error('Erro ao salvar permissões:', err);
      alert('Erro ao salvar permissões.');
    } finally {
      setSaving(false);
    }
  };

  const getAllPermissionsInGroup = (group: PermissionGroup): PermissionKey[] => {
    let keys = group.permissions.map(p => p.key);
    if (group.subGroups) {
      group.subGroups.forEach(sg => {
        keys = [...keys, ...sg.permissions.map(p => p.key)];
      });
    }
    return keys;
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-gray-900 tracking-tight flex items-center gap-3">
            <Shield className="text-blue-600" size={28} /> SEGURANÇA
          </h2>
          <p className="text-gray-500 font-medium">Gestão de controle de acesso baseado em papéis (RBAC).</p>
        </div>
      </div>

      <div className="bg-white rounded-[2.5rem] shadow-xl shadow-gray-200/50 border border-gray-100 p-8 md:p-10">
        <div className="space-y-8">
          {/* Seleção de Perfil */}
          <div className="space-y-3">
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
              <Users size={12} className="text-blue-500" /> Selecione o Perfil para Configurar
            </label>
            <div className="relative">
              <select 
                className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none appearance-none font-bold text-gray-800"
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value as UserRole)}
                disabled={loading || saving}
              >
                {ROLES.map(role => (
                  <option key={role} value={role}>{role}</option>
                ))}
              </select>
              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
                <ChevronDown size={20} />
              </div>
            </div>
          </div>

          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center text-gray-400 gap-4">
              <Loader2 className="animate-spin text-blue-600" size={32} />
              <span className="font-bold uppercase text-[10px] tracking-widest">Carregando Matriz de Permissões...</span>
            </div>
          ) : (
            <div className="space-y-6">
              {PERMISSION_STRUCTURE.map((group) => {
                const groupKeys = getAllPermissionsInGroup(group);
                const allInGroupSelected = groupKeys.every(k => selectedPermissions.has(k));
                const isExpanded = expandedGroups.has(group.id);

                return (
                  <div key={group.id} className="border border-gray-100 rounded-3xl overflow-hidden shadow-sm">
                    <div className="bg-gray-50/50 p-5 flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="p-2.5 bg-white rounded-xl text-blue-600 shadow-sm">
                          <group.icon size={20} />
                        </div>
                        <div>
                          <h3 className="font-black text-gray-900 tracking-tight">{group.label}</h3>
                          <button 
                            onClick={() => toggleGroup(group.id, groupKeys)}
                            className="text-[10px] font-black uppercase tracking-widest text-blue-600 hover:underline"
                          >
                            {allInGroupSelected ? 'Desmarcar Todos' : 'Marcar Todos'}
                          </button>
                        </div>
                      </div>
                      <button 
                        onClick={() => toggleExpand(group.id)}
                        className="p-2 hover:bg-white rounded-lg transition-colors text-gray-400"
                      >
                        {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="p-6 space-y-6 animate-in slide-in-from-top-2 duration-300">
                        {/* Permissões da Entidade Principal */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {group.permissions.map((perm) => (
                            <button
                              key={perm.key}
                              onClick={() => togglePermission(perm.key)}
                              className={`flex items-center gap-3 p-4 rounded-2xl border transition-all text-left ${
                                selectedPermissions.has(perm.key)
                                  ? 'bg-blue-50 border-blue-200 text-blue-900'
                                  : 'bg-white border-gray-100 text-gray-600 hover:bg-gray-50'
                              }`}
                            >
                              {selectedPermissions.has(perm.key) ? (
                                <CheckSquare className="text-blue-600 shrink-0" size={20} />
                              ) : (
                                <Square className="text-gray-300 shrink-0" size={20} />
                              )}
                              <span className="text-sm font-bold">{perm.label}</span>
                            </button>
                          ))}
                        </div>

                        {/* Sub-entidades */}
                        {group.subGroups?.map((sub) => {
                          const subKeys = sub.permissions.map(p => p.key);
                          const allInSubSelected = subKeys.every(k => selectedPermissions.has(k));

                          return (
                            <div key={sub.id} className="pt-6 border-t border-gray-50 space-y-4">
                              <div className="flex items-center justify-between">
                                <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                                  <AlertTriangle size={12} className="text-amber-500" /> {sub.label}
                                </h4>
                                <button 
                                  onClick={() => toggleGroup(sub.id, subKeys)}
                                  className="text-[9px] font-black uppercase tracking-widest text-blue-500 hover:underline"
                                >
                                  {allInSubSelected ? 'Desmarcar Sub-grupo' : 'Marcar Sub-grupo'}
                                </button>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {sub.permissions.map((perm) => (
                                  <button
                                    key={perm.key}
                                    onClick={() => togglePermission(perm.key)}
                                    className={`flex items-center gap-3 p-4 rounded-2xl border transition-all text-left ${
                                      selectedPermissions.has(perm.key)
                                        ? 'bg-amber-50/50 border-amber-200 text-amber-900'
                                        : 'bg-white border-gray-100 text-gray-600 hover:bg-gray-50'
                                    }`}
                                  >
                                    {selectedPermissions.has(perm.key) ? (
                                      <CheckSquare className="text-amber-600 shrink-0" size={20} />
                                    ) : (
                                      <Square className="text-gray-300 shrink-0" size={20} />
                                    )}
                                    <span className="text-sm font-bold">{perm.label}</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-10 border-t border-gray-100 flex justify-end">
            <button
              onClick={handleSave}
              disabled={loading || saving}
              className="w-full md:w-auto flex items-center justify-center gap-3 px-12 py-5 bg-blue-600 text-white rounded-3xl font-black uppercase text-xs hover:bg-blue-700 transition-all shadow-2xl shadow-blue-200 disabled:bg-gray-300 tracking-widest"
            >
              {saving ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="animate-spin" size={18} />
                  Sincronizando...
                </span>
              ) : (
                <>
                  <Save size={20} /> Salvar Atributos do Perfil
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
