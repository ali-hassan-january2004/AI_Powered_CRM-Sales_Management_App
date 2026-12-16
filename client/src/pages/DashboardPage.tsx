import { useAuth } from '../features/auth/useAuth';

export default function DashboardPage() {
  const { user } = useAuth();
  return (
    <div className="rounded-xl bg-white p-6 shadow">
      <h1 className="text-xl font-semibold text-slate-900">Welcome, {user?.name}</h1>
      <p className="mt-2 text-slate-600">
        {user?.role === 'ADMIN'
          ? 'You are signed in as an administrator.'
          : 'You are signed in as a sales representative.'}
      </p>
      <p className="mt-4 text-sm text-slate-400">Dashboard metrics are added in a later phase.</p>
    </div>
  );
}
