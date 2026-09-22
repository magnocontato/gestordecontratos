
import { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { PermissionKey, UserRole } from '../../types';

export function usePermissions(userRole: UserRole | undefined) {
  const [permissions, setPermissions] = useState<Set<PermissionKey>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userRole) {
      setLoading(false);
      return;
    }

    async function fetchPermissions() {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('role_permissions')
          .select('permission_key')
          .eq('role', userRole);

        if (error) throw error;

        const keys = new Set<PermissionKey>(data.map((item: any) => item.permission_key as PermissionKey));
        setPermissions(keys);
      } catch (err) {
        console.error('Erro ao carregar permissões:', err);
      } finally {
        setLoading(false);
      }
    }

    fetchPermissions();
  }, [userRole]);

  const hasPermission = (key: PermissionKey): boolean => {
    return permissions.has(key);
  };

  const checkPermission = (key: PermissionKey): boolean => {
    if (!hasPermission(key)) {
      alert(`Acesso Negado: Seu perfil [${userRole}] não possui permissão para esta ação.`);
      return false;
    }
    return true;
  };

  return { hasPermission, checkPermission, loading, permissions };
}
