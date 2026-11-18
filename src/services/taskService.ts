import { apiRequest } from './apiClient'
import type { PaginatedTasks, Task, TaskInput, TaskUpdate } from '../types/task'

export type TasksResponse = Task[] | PaginatedTasks

export interface TaskListQuery {
  search?: string
  status?: string
  priority?: string
  assignee?: string
  dueBefore?: string
  dueAfter?: string
  page?: number
  limit?: number
}

export function getTasks(query: TaskListQuery = {}, signal?: AbortSignal) {
  const searchParams = new URLSearchParams()
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      searchParams.set(key, String(value))
    }
  })
  const queryString = searchParams.toString()

  return apiRequest<TasksResponse>(
    `/tasks${queryString ? `?${queryString}` : ''}`,
    { signal },
  )
}

export function getTaskById(id: string, signal?: AbortSignal) {
  return apiRequest<Task>(`/tasks/${encodeURIComponent(id)}`, { signal })
}

export function createTask(input: TaskInput, signal?: AbortSignal) {
  return apiRequest<Task>('/tasks', {
    method: 'POST',
    body: input,
    signal,
  })
}

export function updateTask(id: string, input: TaskUpdate, signal?: AbortSignal) {
  return apiRequest<Task>(`/tasks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: input,
    signal,
  })
}

export function deleteTask(id: string, signal?: AbortSignal) {
  return apiRequest<void>(`/tasks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    signal,
  })
}
