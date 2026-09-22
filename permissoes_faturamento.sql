-- Atribui a permissão de alterar status de faturamento ao perfil Financeiro
INSERT INTO public.role_permissions (role, permission_key)
SELECT 'Financeiro', 'FATURAMENTO_STATUS_CHANGE'
WHERE NOT EXISTS (
    SELECT 1 FROM public.role_permissions 
    WHERE role = 'Financeiro' AND permission_key = 'FATURAMENTO_STATUS_CHANGE'
);
