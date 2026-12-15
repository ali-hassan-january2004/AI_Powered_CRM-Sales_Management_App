import { useQuery } from '@tanstack/react-query';
import { api } from './lib/api';

interface HealthResponse {
  status: string;
  timestamp: string;
  uptime: number;
}

export default function App() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['health'],
    queryFn: async () => (await api.get<HealthResponse>('/health')).data,
  });

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="rounded-xl bg-white p-8 shadow">
        <h1 className="text-2xl font-semibold text-slate-900">CRM Sales App</h1>
        <p className="mt-2 text-slate-600">
          API status:{' '}
          {isLoading && <span>checking...</span>}
          {isError && <span className="text-red-600">unreachable</span>}
          {data && <span className="font-medium text-green-600">{data.status}</span>}
        </p>
      </div>
    </main>
  );
}
