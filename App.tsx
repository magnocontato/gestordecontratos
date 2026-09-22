
import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient';
import { 
  LayoutDashboard, 
  FileText, 
  Users, 
  Settings, 
  Menu, 
  X, 
  Plus, 
  Search,
  LogOut,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Briefcase,
  Boxes,
  Handshake,
  Loader2,
  ShieldCheck,
  ShieldAlert,
  Bell,
  BarChart3
} from 'lucide-react';
import { Dashboard } from './components/Dashboard';
import { ContractList } from './components/contracts/ContractList';
import { ContractForm } from './components/contracts/ContractForm';
import { ContractDetails } from './components/contracts/ContractDetails';
import { ClientList } from './components/clients/ClientList';
import { ClientForm } from './components/clients/ClientForm';
import { UserList } from './components/users/UserList';
import { UserForm } from './components/users/UserForm';
import { SecurityManager } from './components/security/SecurityManager';
import { NotificationManager } from './components/notifications/NotificationManager';
import { InvoicingNotificationManager } from './components/notifications/InvoicingNotificationManager';
import { LoginForm } from './components/auth/LoginForm';
import { ConfirmationView } from './components/auth/ConfirmationView';
import { BMMList } from './components/projects/BMMList';
import { BMMInvoicing } from './components/projects/BMMInvoicing';
import { InvoicingReport } from './components/reports/InvoicingReport';
import { usePermissions } from './src/hooks/usePermissions';
import { Profile, PermissionKey } from './types';

type View = 'dashboard' | 'contracts' | 'contract-details' | 'new-contract' | 'edit-contract' | 'clients' | 'new-client' | 'settings' | 'new-user' | 'security' | 'notifications' | 'projects' | 'invoicing' | 'notif-invoicing' | 'report-invoicing';

const views: Record<View, string> = {
  'dashboard': 'Dashboard',
  'contracts': 'Contratos',
  'contract-details': 'Detalhes do Contrato',
  'new-contract': 'Novo Contrato',
  'edit-contract': 'Editar Contrato',
  'clients': 'Clientes',
  'new-client': 'Novo Cliente',
  'settings': 'Configurações de Usuários',
  'new-user': 'Novo Usuário',
  'security': 'Segurança (RBAC)',
  'notifications': 'Notificador de Vencimentos',
  'notif-invoicing': 'Notificador de Faturamento',
  'projects': 'Gerência BMMs',
  'invoicing': 'Faturamento',
  'report-invoicing': 'Relatório de Faturamento'
};

const App: React.FC = () => {
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  
  const [currentView, setCurrentView] = useState<View>(() => {
    const saved = localStorage.getItem('app_current_view');
    return (saved as View) || 'dashboard';
  });
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [expandedNavGroups, setExpandedNavGroups] = useState<Set<string>>(new Set(['projects']));
  const [selectedContractId, setSelectedContractId] = useState<string | null>(null);
  const [editingContractId, setEditingContractId] = useState<string | null>(null);
  const [initialFormTab, setInitialFormTab] = useState<'contract' | 'client' | 'projects' | undefined>(undefined);
  const [contractFilterClientId, setContractFilterClientId] = useState<string | null>(null);

  const [isPublicConfirm, setIsPublicConfirm] = useState(false);

  const { hasPermission, checkPermission, loading: permsLoading } = usePermissions(profile?.role);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('view') === 'confirm') {
      setIsPublicConfirm(true);
    }

    const initAuth = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) {
          console.warn("Auth session recovery error:", error.message);
          // If the refresh token is invalid or not found, we must clear the session
          if (error.message.includes('Refresh Token Not Found') || error.message.includes('invalid_grant') || error.status === 400) {
            try {
              await supabase.auth.signOut();
            } catch (signOutErr) {
              // Ignore signOut errors if we're already failing to refresh
              localStorage.removeItem('supabase.auth.token'); // Fallback manual clear if SDK fails
            }
            setSession(null);
            setProfile(null);
            setAuthLoading(false);
            return;
          }
        }
        
        setSession(session);
        if (session) {
          await fetchProfile(session.user.id);
        } else {
          setAuthLoading(false);
        }
      } catch (err: any) {
        console.error("Fatal auth initialization error:", err);
        if (err?.message?.includes('Refresh Token Not Found')) {
          try {
            await supabase.auth.signOut();
          } catch (e) {}
        }
        setAuthLoading(false);
      }
    };

    initAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      if (session) {
        fetchProfile(session.user.id);
      }
      else {
        setProfile(null);
        setAuthLoading(false);
      }

      if ((event as string) === 'TOKEN_REFRESH_FAILED') {
        supabase.auth.signOut();
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    localStorage.setItem('app_current_view', currentView);
  }, [currentView]);

  const fetchProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      
      if (error) {
        console.error("Erro ao buscar perfil:", error.message);
        // Se não conseguir buscar o perfil, pode ser um problema de permissão ou sessão
        if (error.code === 'PGRST116') {
          setProfile(null);
        }
      }
      
      if (data) setProfile(data);
    } catch (err) {
      console.error("Erro fatal ao buscar perfil:", err);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const handleFinishConfirmation = () => {
    window.history.replaceState({}, '', window.location.pathname);
    setIsPublicConfirm(false);
  };

  if (isPublicConfirm) {
    return <ConfirmationView onFinish={handleFinishConfirmation} />;
  }

  if (authLoading || permsLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center">
        <Loader2 className="text-blue-500 animate-spin mb-4" size={40} />
        <p className="text-slate-400 font-bold tracking-widest text-xs uppercase">Carregando Ambiente...</p>
      </div>
    );
  }

  if (!session) {
    return <LoginForm onNavigateToConfirm={() => setIsPublicConfirm(true)} />;
  }

  const RestrictedAccess = ({ entity }: { entity: string }) => (
    <div className="flex flex-col items-center justify-center h-96 gap-4 text-center">
      <div className="w-20 h-20 bg-amber-50 text-amber-500 rounded-full flex items-center justify-center mb-2">
        <ShieldAlert size={40} />
      </div>
      <h3 className="text-xl font-black text-gray-900 uppercase tracking-tight">Acesso Restrito</h3>
      <p className="text-gray-500 max-w-md">Seu perfil não possui permissões para visualizar a tela de {entity}. Entre em contato com o administrador.</p>
    </div>
  );

  const renderContent = () => {
    switch (currentView) {
      case 'dashboard':
        return <Dashboard 
          onViewChange={setCurrentView} 
          hasPermission={hasPermission}
        />;
      case 'contracts':
        if (!hasPermission('CONTRATOS_SCREEN')) return <RestrictedAccess entity="Contratos" />;
        return (
          <ContractList 
            onAddClick={() => {
              if (checkPermission('CONTRATOS_CREATE')) setCurrentView('new-contract');
            }} 
            onViewContract={(id) => { 
              if (checkPermission('CONTRATOS_VIEW')) {
                setSelectedContractId(id); 
                setCurrentView('contract-details'); 
              }
            }}
            onEditContract={(id) => { 
              if (checkPermission('CONTRATOS_EDIT')) {
                setEditingContractId(id); 
                setInitialFormTab('contract');
                setCurrentView('edit-contract'); 
              }
            }}
            filterClientId={contractFilterClientId}
            onClearFilter={() => setContractFilterClientId(null)}
            hasPermission={hasPermission}
            checkPermission={checkPermission}
          />
        );
      case 'contract-details':
        if (!hasPermission('CONTRATOS_SCREEN')) return <RestrictedAccess entity="Contratos" />;
        return selectedContractId ? (
          <ContractDetails 
            contractId={selectedContractId} 
            onBack={() => setCurrentView('contracts')} 
            onEditItems={(id) => {
              if (checkPermission('CONTRATOS_EDIT')) {
                setEditingContractId(id);
                setInitialFormTab('projects');
                setCurrentView('edit-contract');
              }
            }}
            hasPermission={hasPermission}
            checkPermission={checkPermission}
          />
        ) : null;
      case 'new-contract':
        if (!hasPermission('CONTRATOS_CREATE')) return <RestrictedAccess entity="Novo Contrato" />;
        return (
          <ContractForm 
            onCancel={() => setCurrentView('contracts')} 
            onSuccess={() => setCurrentView('contracts')} 
          />
        );
      case 'edit-contract':
        if (!hasPermission('CONTRATOS_EDIT')) return <RestrictedAccess entity="Editar Contrato" />;
        return editingContractId ? (
          <ContractForm 
            contractId={editingContractId}
            initialTab={initialFormTab}
            onCancel={() => setCurrentView('contracts')} 
            onSuccess={() => setCurrentView('contracts')} 
          />
        ) : null;
      case 'clients':
        if (!hasPermission('CLIENTES_SCREEN')) return <RestrictedAccess entity="Clientes" />;
        return (
          <ClientList 
            onAddClick={() => {
              if (checkPermission('CLIENTES_CREATE')) setCurrentView('new-client');
            }} 
            onViewContracts={(clientId) => { 
              if (checkPermission('CONTRATOS_VIEW')) {
                setContractFilterClientId(clientId); 
                setCurrentView('contracts'); 
              }
            }}
            hasPermission={hasPermission}
            checkPermission={checkPermission}
          />
        );
      case 'new-client':
        if (!hasPermission('CLIENTES_CREATE')) return <RestrictedAccess entity="Novo Cliente" />;
        return (
          <ClientForm 
            onCancel={() => setCurrentView('clients')} 
            onSuccess={() => setCurrentView('clients')} 
          />
        );
      case 'settings':
        if (!hasPermission('USUARIOS_SCREEN')) return <RestrictedAccess entity="Usuários" />;
        return (
          <UserList 
            onAddClick={() => {
              if (checkPermission('USUARIOS_CREATE')) setCurrentView('new-user');
            }}
            hasPermission={hasPermission}
            checkPermission={checkPermission}
          />
        );
      case 'new-user':
        if (!hasPermission('USUARIOS_CREATE')) return <RestrictedAccess entity="Novo Usuário" />;
        return (
          <UserForm 
            onCancel={() => setCurrentView('settings')} 
            onSuccess={() => setCurrentView('settings')} 
          />
        );
      case 'security':
        if (!hasPermission('SEGURANCA_SCREEN')) return <RestrictedAccess entity="Segurança" />;
        return <SecurityManager />;
      case 'projects':
        if (!hasPermission('PROJETOS_SCREEN')) return <RestrictedAccess entity="Projetos" />;
        return <BMMList hasPermission={hasPermission} checkPermission={checkPermission} />;
      case 'invoicing':
        if (!hasPermission('FATURAMENTO_SCREEN')) return <RestrictedAccess entity="Faturamento" />;
        return <BMMInvoicing hasPermission={hasPermission} checkPermission={checkPermission} />;
      case 'notifications':
        if (!hasPermission('NOTIFICACOES_VENCIMENTOS_VIEW')) return <RestrictedAccess entity="Notificador" />;
        return <NotificationManager hasPermission={hasPermission} checkPermission={checkPermission} />;
      case 'notif-invoicing':
        if (!hasPermission('NOTIFICACOES_FATURAMENTO_VIEW')) return <RestrictedAccess entity="Notificador de Faturamento" />;
        return <InvoicingNotificationManager hasPermission={hasPermission} checkPermission={checkPermission} />;
      case 'report-invoicing':
        if (!hasPermission('RELATORIOS_FATURAMENTO_VIEW')) return <RestrictedAccess entity="Relatório de Faturamento" />;
        return <InvoicingReport />;
      default:
        return <div className="p-8 text-center text-gray-500">Página em desenvolvimento.</div>;
    }
  };

  const toggleNavGroup = (groupId: string) => {
    const newSet = new Set(expandedNavGroups);
    if (newSet.has(groupId)) {
      newSet.delete(groupId);
    } else {
      newSet.add(groupId);
    }
    setExpandedNavGroups(newSet);
  };

  const navItems = [
    { id: 'dashboard' as View, label: 'Dashboard', icon: LayoutDashboard, permission: 'DASHBOARD_VIEW' as PermissionKey },
    { 
      id: 'reports_group', 
      label: 'Relatórios', 
      icon: BarChart3,
      isGroup: true,
      subItems: [
        { id: 'report-invoicing' as View, label: 'Faturamento', permission: 'RELATORIOS_FATURAMENTO_VIEW' as PermissionKey }
      ]
    },
    { 
      id: 'projects_group', 
      label: 'Projetos', 
      icon: Briefcase,
      isGroup: true,
      subItems: [
        { id: 'projects' as View, label: 'Gerência BMMs', permission: 'PROJETOS_SCREEN' as PermissionKey },
        { id: 'invoicing' as View, label: 'Faturamento', permission: 'FATURAMENTO_SCREEN' as PermissionKey }
      ]
    },
    { id: 'contracts' as View, label: 'Contratos', icon: FileText, permission: 'CONTRATOS_SCREEN' as PermissionKey },
    { id: 'clients' as View, label: 'Clientes', icon: Handshake, permission: 'CLIENTES_SCREEN' as PermissionKey },
    { 
      id: 'notifications_group',
      label: 'Notificador', 
      icon: Bell,
      isGroup: true,
      subItems: [
        { id: 'notifications' as View, label: 'Vencimentos', permission: 'NOTIFICACOES_VENCIMENTOS_VIEW' as PermissionKey },
        { id: 'notif-invoicing' as View, label: 'Faturamento', permission: 'NOTIFICACOES_FATURAMENTO_VIEW' as PermissionKey }
      ]
    },
    { id: 'settings' as View, label: 'Usuários', icon: Users, permission: 'USUARIOS_SCREEN' as PermissionKey },
    { id: 'security' as View, label: 'Segurança', icon: ShieldCheck, permission: 'SEGURANCA_SCREEN' as PermissionKey },
  ];

  return (
    <div className="min-h-screen flex bg-gray-50">
      <aside className={`bg-slate-900 text-white transition-all duration-300 ${isSidebarOpen ? 'w-64' : 'w-20'} flex flex-col fixed inset-y-0 z-50`}>
        <div className="p-6 flex items-center justify-between border-b border-slate-800">
          {isSidebarOpen ? (
            <div className="flex items-center gap-2 font-bold text-xl tracking-tight">
              <Boxes color="red" size={50} className="text-blue-400" />
              <span>Gestão de Contratos</span>
            </div>
          ) : (
            <Boxes className="text-blue-400 mx-auto" />
          )}
        </div>

        <nav className="flex-1 mt-6 px-3 space-y-1">
          {navItems.map((item) => {
            if (item.isGroup) {
              const visibleSubItems = item.subItems?.filter(sub => hasPermission(sub.permission as PermissionKey)) || [];
              if (visibleSubItems.length === 0) return null;

              const isExpanded = expandedNavGroups.has(item.id);
              const hasActiveSubItem = visibleSubItems.some(sub => currentView === sub.id);

              return (
                <div key={item.id} className="space-y-1">
                  <button
                    onClick={() => {
                      if (isSidebarOpen) {
                        toggleNavGroup(item.id);
                      } else {
                        setIsSidebarOpen(true);
                        setExpandedNavGroups(new Set([item.id]));
                      }
                    }}
                    className={`w-full flex items-center justify-between p-3 rounded-lg transition-colors ${
                      hasActiveSubItem ? 'bg-slate-800 text-white' : 'hover:bg-slate-800 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <item.icon size={20} />
                      {isSidebarOpen && <span>{item.label}</span>}
                    </div>
                    {isSidebarOpen && (
                      isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />
                    )}
                  </button>
                  
                  {isSidebarOpen && isExpanded && visibleSubItems.map((sub) => (
                    <button
                      key={sub.id}
                      onClick={() => setCurrentView(sub.id as View)}
                      className={`w-full flex items-center gap-3 pl-11 p-2 text-sm rounded-lg transition-colors ${
                        currentView === sub.id ? 'text-blue-400 font-bold' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                      }`}
                    >
                      <span>{sub.label}</span>
                    </button>
                  ))}
                </div>
              );
            }

            if (item.permission && !hasPermission(item.permission as PermissionKey)) return null;

            return (
              <button
                key={item.id}
                onClick={() => {
                  setCurrentView(item.id as View);
                  if (item.id === 'contracts') setContractFilterClientId(null);
                }}
                className={`w-full flex items-center gap-3 p-3 rounded-lg transition-colors ${
                  currentView === item.id || 
                  (item.id === 'contracts' && (currentView === 'contract-details' || currentView === 'edit-contract' || currentView === 'new-contract')) || 
                  (item.id === 'clients' && currentView === 'new-client') ||
                  (item.id === 'settings' && currentView === 'new-user')
                  ? 'bg-blue-600 text-white' 
                  : 'hover:bg-slate-800 text-slate-300'
                }`}
              >
                <item.icon size={20} />
                {isSidebarOpen && <span>{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800">
          <button 
            onClick={handleLogout}
            className={`w-full flex items-center gap-3 p-3 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors`}
          >
            <LogOut size={20} />
            {isSidebarOpen && <span>Sair</span>}
          </button>
        </div>
      </aside>

      <main className={`flex-1 transition-all duration-300 ${isSidebarOpen ? 'ml-64' : 'ml-20'}`}>
        <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-8 sticky top-0 z-40">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-2 hover:bg-gray-100 rounded-lg text-gray-500"
            >
              <Menu size={20} />
            </button>
            <h1 className="text-lg font-semibold text-gray-800">
              {views[currentView]}
            </h1>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3 border-l pl-4 ml-4">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-medium">{profile?.nome || 'Carregando...'}</p>
                <p className="text-xs text-gray-500 font-black uppercase tracking-widest">{profile?.role || '---'}</p>
              </div>
              <img 
                src={`https://ui-avatars.com/api/?name=${profile?.nome || 'User'}&background=2563eb&color=fff`}
                alt="Avatar" 
                className="w-10 h-10 rounded-full border border-gray-200"
              />
            </div>
          </div>
        </header>

        <div className="p-8">
          {renderContent()}
        </div>
      </main>
    </div>
  );
};

export default App;
