import { Link } from 'react-router-dom';

export default function ForbiddenPage() {
  return (
    <div className="rounded-xl bg-white p-6 shadow">
      <h1 className="text-xl font-semibold text-slate-900">403: Access denied</h1>
      <p className="mt-2 text-slate-600">You do not have permission to view this page.</p>
      <Link to="/" className="mt-4 inline-block text-sm text-blue-600 hover:underline">
        Back to dashboard
      </Link>
    </div>
  );
}
