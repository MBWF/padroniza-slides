import { useQuery } from '@tanstack/react-query';
import { fetchTemplates } from '../services/api';

export function useTemplates() {
  return useQuery({
    queryKey: ['templates'],
    queryFn: fetchTemplates,
    staleTime: 5 * 60 * 1000,
  });
}
