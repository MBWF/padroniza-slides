import { useQuery } from '@tanstack/react-query';
import { getMaterialStatus, getMaterialPreview } from '../services/api';

export function useMaterialStatus(id: string | null, enabled = false) {
  return useQuery({
    queryKey: ['material', id, 'status'],
    queryFn: () => getMaterialStatus(id!),
    enabled: !!id && enabled,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (status === 'concluido' || status === 'erro') return false;
      return 1500;
    },
  });
}

export function useMaterialPreview(id: string | null, enabled = false) {
  return useQuery({
    queryKey: ['material', id, 'preview'],
    queryFn: () => getMaterialPreview(id!),
    enabled: !!id && enabled,
  });
}
