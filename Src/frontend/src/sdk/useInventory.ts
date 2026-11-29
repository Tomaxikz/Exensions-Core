import { useQuery } from '@tanstack/react-query';
import getAdminExtensions from '@/api/admin/extensions/getAdminExtensions.ts';
import getExtensionStatus from '@/api/admin/extensions/manage/getExtensionStatus.ts';
import { useAdminCan } from '@/plugins/usePermissions.ts';

export function useInventory() {
  const canRead = useAdminCan('extensions.read');
  const canManage = useAdminCan('extensions.manage');
  const list = useQuery({
    queryKey: ['tomaxikz', 'inventory'],
    queryFn: getAdminExtensions,
    enabled: canRead,
    refetchInterval: 15000,
  });
  const status = useQuery({
    queryKey: ['tomaxikz', 'status'],
    queryFn: getExtensionStatus,
    enabled: canManage && !!list.data && !list.data.managementDisabled,
    refetchInterval: 10000,
  });
  return { list, status, canRead, canManage };
}
