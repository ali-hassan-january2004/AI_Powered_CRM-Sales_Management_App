import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../features/auth/useAuth';
import {
  createTask,
  deleteTask,
  listTasks,
  updateTaskStatus,
  type CreateTaskPayload,
  type TaskView,
} from '../features/tasks/tasks.api';
import TaskForm from '../features/tasks/TaskForm';
import { TaskStatusBadge } from '../features/tasks/TaskStatusBadge';
import { api, getErrorMessage } from '../lib/api';
import type { ApiSuccess, Task, TaskStatus, User } from '../types';

const PAGE_SIZE = 10;

const VIEWS: { value: TaskView; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

function renderTaskLink(task: Task) {
  if (task.lead) {
    return (
      <Link to={`/leads/${task.lead.id}`} className="text-sky-700 hover:underline">
        Lead: {task.lead.name}
      </Link>
    );
  }
  if (task.deal) {
    return (
      <Link to={`/deals/${task.deal.id}`} className="text-sky-700 hover:underline">
        Deal: {task.deal.title}
      </Link>
    );
  }
  if (task.contact) {
    return (
      <Link to={`/contacts/${task.contact.id}`} className="text-sky-700 hover:underline">
        Contact: {task.contact.name}
      </Link>
    );
  }
  return '—';
}

export default function TasksPage() {
  const queryClient = useQueryClient();
  const { user: actor } = useAuth();
  const isAdmin = actor?.role === 'ADMIN';

  const [page, setPage] = useState(1);
  const [view, setView] = useState<TaskView>('all');
  const [search, setSearch] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const usersQuery = useQuery({
    queryKey: ['users', 'active-options'],
    enabled: isAdmin,
    queryFn: async () =>
      (await api.get<ApiSuccess<User[]>>('/users', { params: { limit: 100, isActive: 'true' } }))
        .data.data,
  });

  const tasksQuery = useQuery({
    queryKey: ['tasks', { page, view, search, assigneeId }],
    queryFn: () =>
      listTasks({
        page,
        limit: PAGE_SIZE,
        view,
        search: search.trim() || undefined,
        assigneeId: isAdmin ? assigneeId || undefined : undefined,
        sortBy: 'dueDate',
        sortOrder: 'asc',
      }),
  });

  const createMutation = useMutation({
    mutationFn: (payload: CreateTaskPayload) => createTask(payload),
    onSuccess: () => {
      setFormError(null);
      setShowCreate(false);
      setPage(1);
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: (err) => setFormError(getErrorMessage(err, 'Could not create task')),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TaskStatus }) =>
      updateTaskStatus(id, status),
    onSuccess: () => {
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: (err) => setActionError(getErrorMessage(err, 'Could not update task status')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteTask(id),
    onSuccess: () => {
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: (err) => setActionError(getErrorMessage(err, 'Could not delete task')),
  });

  const tasks = tasksQuery.data?.data ?? [];
  const meta = tasksQuery.data?.meta;
  const nowMs = tasksQuery.dataUpdatedAt;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Tasks</h1>
          <p className="text-sm text-slate-500">
            {isAdmin ? 'Follow-ups across the team' : 'Follow-up tasks assigned to you'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setShowCreate((prev) => !prev);
          }}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
        >
          {showCreate ? 'Close form' : 'New task'}
        </button>
      </div>

      {showCreate && (
        <div className="rounded-xl bg-white p-6 shadow">
          <h2 className="mb-4 font-medium text-slate-800">Add task</h2>
          <TaskForm
            users={usersQuery.data ?? []}
            submitting={createMutation.isPending}
            error={formError}
            onCancel={() => setShowCreate(false)}
            onSubmit={(payload) => createMutation.mutate(payload)}
          />
        </div>
      )}

      <div className="space-y-3 rounded-xl bg-white p-4 shadow">
        <div className="flex flex-wrap gap-2">
          {VIEWS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => {
                setView(tab.value);
                setPage(1);
              }}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                view === tab.value
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            placeholder="Search task title or description..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="rounded-md border px-3 py-2 text-sm"
          />
          {isAdmin && (
            <select
              aria-label="Filter by assignee"
              value={assigneeId}
              onChange={(e) => {
                setAssigneeId(e.target.value);
                setPage(1);
              }}
              className="rounded-md border bg-white px-3 py-2 text-sm"
            >
              <option value="">All assignees</option>
              {(usersQuery.data ?? []).map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {actionError && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {actionError}
        </p>
      )}

      <div className="overflow-x-auto rounded-xl bg-white shadow">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3">Task</th>
              <th className="px-4 py-3">Linked to</th>
              <th className="px-4 py-3">Due date</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Assignee</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {tasksQuery.isLoading && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-slate-500">
                  Loading...
                </td>
              </tr>
            )}
            {tasksQuery.isError && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-red-600">
                  Could not load tasks.
                </td>
              </tr>
            )}
            {!tasksQuery.isLoading && !tasksQuery.isError && tasks.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-slate-500">
                  No tasks in this view.
                </td>
              </tr>
            )}
            {tasks.map((task) => {
              const isOverdue =
                task.status === 'PENDING' && new Date(task.dueDate).getTime() < nowMs;
              return (
                <tr key={task.id} className="border-b last:border-0 hover:bg-slate-50/60">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{task.title}</div>
                    {task.description && (
                      <div className="text-xs text-slate-500">{task.description}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs">{renderTaskLink(task)}</td>
                  <td className={`px-4 py-3 ${isOverdue ? 'font-medium text-red-700' : 'text-slate-600'}`}>
                    {new Date(task.dueDate).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <TaskStatusBadge status={task.status} overdue={isOverdue} />
                  </td>
                  <td className="px-4 py-3 text-slate-600">{task.assignee.name}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1.5">
                      {task.status === 'PENDING' ? (
                        <>
                          <button
                            type="button"
                            disabled={statusMutation.isPending}
                            onClick={() =>
                              statusMutation.mutate({ id: task.id, status: 'COMPLETED' })
                            }
                            className="rounded-md bg-green-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-40"
                          >
                            Complete
                          </button>
                          <button
                            type="button"
                            disabled={statusMutation.isPending}
                            onClick={() =>
                              statusMutation.mutate({ id: task.id, status: 'CANCELLED' })
                            }
                            className="rounded-md border px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={statusMutation.isPending}
                          onClick={() =>
                            statusMutation.mutate({ id: task.id, status: 'PENDING' })
                          }
                          className="rounded-md border px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                        >
                          Reopen
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={deleteMutation.isPending}
                        onClick={() => {
                          if (window.confirm(`Delete task "${task.title}"?`)) {
                            deleteMutation.mutate(task.id);
                          }
                        }}
                        className="rounded-md border border-red-200 px-2.5 py-1 text-xs text-red-700 hover:bg-red-50 disabled:opacity-40"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {meta && (
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span>
            Page {meta.page} of {Math.max(meta.totalPages, 1)} ({meta.total} tasks)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-md border px-3 py-1 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-md border px-3 py-1 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
