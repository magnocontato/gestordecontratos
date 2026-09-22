
import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { 
  Save, 
  ChevronLeft,
  User,
  ShieldCheck,
  IdCard,
  Mail,
  Eye,
  EyeOff,
  AlertCircle,
  Lock,
  ExternalLink,
  Settings
} from 'lucide-react';
import { UserRole } from '../../types';

interface UserFormProps {
  onCancel: () => void;
  onSuccess: () => void;
}

export const UserForm: React.FC<UserFormProps> = ({ onCancel, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isRateLimited, setIsRateLimited] = useState(false);
  const [isEmailError, setIsEmailError] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  
  const [formData, setFormData] = useState({
    nome: '',
    matricula: '',
    email: '',
    password: '',
    role: 'Técnico' as UserRole
  });

  // Gerenciador do cronômetro de cooldown
  useEffect(() => {
    let timer: any;
    if (cooldown > 0) {
      timer = setInterval(() => setCooldown(prev => prev - 1), 1000);
    }
    return () => clearInterval(timer);
  }, [cooldown]);

  const validateEmail = (email: string) => {
    return String(email)
      .toLowerCase()
      .match(
        /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/
      );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cooldown > 0) return;

    setLoading(true);
    setError(null);
    setIsEmailError(false);
    setIsRateLimited(false);

    const trimmedEmail = formData.email.trim();
    const trimmedNome = formData.nome.trim();
    const trimmedMatricula = formData.matricula.trim();

    try {
      if (!validateEmail(trimmedEmail)) {
        throw new Error("O endereço de e-mail informado não possui um formato válido.");
      }

      if (formData.password.length < 6) {
        throw new Error("A senha deve conter no mínimo 6 caracteres.");
      }

      const { data, error: authError } = await supabase.auth.signUp({
        email: trimmedEmail,
        password: formData.password,
        options: {
          data: {
            nome: trimmedNome,
            matricula: trimmedMatricula,
            role: formData.role
          }
        }
      });

      if (authError) {
        const msg = authError.message.toLowerCase();
        
        if (msg.includes('rate limit exceeded')) {
          setIsRateLimited(true);
          setCooldown(60);
          throw new Error("Limite de segurança atingido (Rate Limit).");
        }

        if (msg.includes('error sending confirmation email')) {
          setIsEmailError(true);
          throw new Error("Erro ao enviar e-mail de confirmação. O serviço de e-mail do Supabase não está configurado ou está bloqueado.");
        }

        if (msg.includes('database error')) {
          throw new Error("Conflito de dados: Verifique se este e-mail ou matrícula já estão em uso.");
        }
        
        throw authError;
      }

      if (data.user) {
        onSuccess();
      }
    } catch (err: any) {
      setError(err.message || "Erro inesperado ao criar acesso.");
      console.error("Erro no cadastro:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <button onClick={onCancel} className="p-2.5 hover:bg-white rounded-xl border border-gray-200 text-gray-500 transition-all shadow-sm">
            <ChevronLeft size={20} />
          </button>
          <div>
            <h2 className="text-2xl font-black text-gray-900 tracking-tight">Novo Usuário</h2>
            <p className="text-gray-500 text-sm font-medium">Configuração de acesso ao portal corporativo.</p>
          </div>
        </div>
      </div>

      <div className="space-y-6">
        {/* Alerta de Erro com Troubleshooting */}
        {error && (
          <div className="bg-white border-l-4 border-red-500 rounded-2xl shadow-lg shadow-red-100 p-6 animate-in shake duration-300">
            <div className="flex items-start gap-4">
              <div className="p-2 bg-red-100 text-red-600 rounded-lg">
                <AlertCircle size={24} />
              </div>
              <div className="flex-1">
                <h3 className="font-black text-red-900 text-sm uppercase tracking-tight">Erro no Cadastro</h3>
                <p className="text-red-700 text-sm font-medium mt-1 leading-relaxed">{error}</p>
                
                {(isRateLimited || isEmailError) && (
                  <div className="mt-4 p-5 bg-slate-50 rounded-2xl border border-slate-200 shadow-inner">
                    <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-2 mb-3">
                      <Settings size={12} className="text-blue-500" /> Solução no Dashboard do Supabase:
                    </h4>
                    <div className="space-y-4">
                      {isEmailError && (
                        <div className="text-xs text-slate-600 space-y-2 font-medium">
                          <p className="bg-blue-50 text-blue-700 p-2 rounded-lg font-bold">Para permitir o cadastro imediato sem erro de e-mail:</p>
                          <ol className="list-decimal list-inside space-y-1 pl-1">
                            <li>Vá em <span className="font-bold">Authentication</span> {' > '} <span className="font-bold">Providers</span>.</li>
                            <li>Clique em <span className="font-bold">Email</span> para expandir.</li>
                            <li><span className="text-red-600 font-bold">DESATIVE</span> a opção <span className="font-bold">"Confirm email"</span>.</li>
                            <li>Clique em <span className="font-bold">Save</span> no final da página.</li>
                          </ol>
                        </div>
                      )}
                      
                      {isRateLimited && (
                        <div className="text-xs text-slate-600 space-y-2 font-medium">
                          <p className="bg-orange-50 text-orange-700 p-2 rounded-lg font-bold">Para resolver o limite de tentativas:</p>
                          <ol className="list-decimal list-inside space-y-1 pl-1">
                            <li>Vá em <span className="font-bold">Authentication</span> {' > '} <span className="font-bold">Settings</span>.</li>
                            <li>Procure a seção <span className="font-bold">Rate Limits</span>.</li>
                            <li>Aumente o valor de <span className="font-bold">"Email rate limit"</span> ou aguarde o tempo de espera.</li>
                          </ol>
                        </div>
                      )}

                      <a 
                        href="https://supabase.com/dashboard" 
                        target="_blank" 
                        rel="noreferrer"
                        className="mt-2 inline-flex items-center gap-2 text-blue-600 text-[10px] font-black uppercase hover:underline bg-white px-3 py-2 rounded-lg border border-slate-200 shadow-sm"
                      >
                        Abrir Console Supabase <ExternalLink size={10} />
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="bg-white rounded-3xl shadow-xl shadow-gray-200/50 border border-gray-100 p-10">
          <form onSubmit={handleSave} className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-1.5 md:col-span-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                  <User size={12} className="text-blue-500" /> Nome Completo
                </label>
                <input 
                  required
                  type="text" 
                  className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800"
                  placeholder="Ex: Roberto Almeida Souza"
                  value={formData.nome}
                  onChange={e => setFormData({...formData, nome: e.target.value})}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                  <IdCard size={12} className="text-blue-500" /> Matrícula
                </label>
                <input 
                  type="text" 
                  className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800"
                  placeholder="Ex: ENG-4022"
                  value={formData.matricula}
                  onChange={e => setFormData({...formData, matricula: e.target.value})}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                  <ShieldCheck size={12} className="text-blue-500" /> Nível (Role)
                </label>
                <select 
                  className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none appearance-none font-bold text-gray-800"
                  value={formData.role}
                  onChange={e => setFormData({...formData, role: e.target.value as UserRole})}
                >
                  <option value="Diretoria">Diretoria</option>
                  <option value="Gerência">Gerência</option>
                  <option value="Financeiro">Financeiro</option>
                  <option value="Administrativo">Administrativo</option>
                  <option value="Técnico">Técnico</option>
                  <option value="Sistema">Sistema</option>
                </select>
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                  <Mail size={12} className="text-blue-500" /> E-mail Corporativo
                </label>
                <input 
                  required
                  type="email" 
                  className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800"
                  placeholder="Ex: roberto@empresa.com.br"
                  value={formData.email}
                  onChange={e => setFormData({...formData, email: e.target.value})}
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                  <Lock size={12} className="text-blue-500" /> Senha Inicial
                </label>
                <div className="relative">
                  <input 
                    required
                    type={showPassword ? "text" : "password"} 
                    className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-800 pr-12"
                    placeholder="Mínimo 6 caracteres"
                    value={formData.password}
                    onChange={e => setFormData({...formData, password: e.target.value})}
                  />
                  <button 
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-blue-600 transition-colors"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-8 border-t border-gray-100 flex flex-col sm:flex-row gap-4 items-center justify-between">
              <p className="text-[10px] text-gray-400 font-medium italic max-w-[200px]">
                {cooldown > 0 
                  ? `Aguarde ${cooldown}s para uma nova tentativa.` 
                  : 'Certifique-se que o Supabase está configurado corretamente.'}
              </p>
              <button 
                type="submit"
                disabled={loading || cooldown > 0}
                className="w-full sm:w-auto flex items-center justify-center gap-3 px-10 py-4 bg-blue-600 text-white rounded-2xl font-black uppercase text-xs hover:bg-blue-700 transition-all shadow-xl shadow-blue-200 disabled:bg-gray-300 tracking-widest"
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    Processando...
                  </span>
                ) : cooldown > 0 ? (
                  `Bloqueado (${cooldown}s)`
                ) : (
                  <>
                    <Save size={18} /> Finalizar Cadastro
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
