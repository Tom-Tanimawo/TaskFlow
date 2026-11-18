import { useEffect, useState, type FormEvent } from 'react'
import './App.css'
import { useAuth } from './context/AuthContext'
import { ApiError } from './services/apiClient'
import {
  createTask,
  deleteTask,
  getTasks,
  updateTask,
} from './services/taskService'
import type { Task, TaskPriority, TaskStatus, TaskUpdate } from './types/task'

type Screen = 'tasks' | 'login' | 'register'

function App() {
  const { session, isLoading } = useAuth()
  const [screen, setScreen] = useState<Screen>('login')

  if (isLoading) {
    return (
      <main className="auth-shell">
        <p role="status" className="status-message">Checking your session...</p>
      </main>
    )
  }

  if (session) {
    return <TasksScreen />
  }

  if (screen === 'register') {
    return <RegisterForm onSwitch={() => setScreen('login')} />
  }

  return <LoginForm onSwitch={() => setScreen('register')} />
}

function LoginForm({ onSwitch }: { onSwitch: () => void }) {
  const { login, isSubmitting, error, clearError } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    await login(email, password)
    setPassword('')
  }

  return (
    <main className="auth-shell">
      <section className="auth-card" aria-labelledby="login-title">
        <h1 id="login-title">Sign in to TaskFlow</h1>
        {error && <p className="form-error" role="alert">{error}</p>}
        <form onSubmit={handleLogin} onChange={clearError}>
          <label htmlFor="login-email">Email</label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />

          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
        <button type="button" className="text-button" onClick={onSwitch}>
          Create an account
        </button>
      </section>
    </main>
  )
}

function RegisterForm({ onSwitch }: { onSwitch: () => void }) {
  const { register, isSubmitting, error, clearError } = useAuth()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [success, setSuccess] = useState('')

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSuccess('')
    const registered = await register({ name, email, password, confirmPassword })
    setPassword('')
    setConfirmPassword('')
    if (registered) {
      setSuccess('Registration successful. You can now sign in.')
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-card" aria-labelledby="register-title">
        <h1 id="register-title">Create a TaskFlow account</h1>
        {error && <p className="form-error" role="alert">{error}</p>}
        {success && <p className="form-success" role="status">{success}</p>}
        <form onSubmit={handleSubmit} onChange={clearError}>
          <label htmlFor="register-name">Name</label>
          <input
            id="register-name"
            name="name"
            type="text"
            autoComplete="name"
            minLength={2}
            maxLength={100}
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />

          <label htmlFor="register-email">Email</label>
          <input
            id="register-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <label htmlFor="register-password">Password</label>
          <input
            id="register-password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />

          <label htmlFor="register-confirm-password">Confirm password</label>
          <input
            id="register-confirm-password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            required
          />

          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>
        <button type="button" className="text-button" onClick={onSwitch}>
          Back to sign in
        </button>
      </section>
    </main>
  )
}

function TasksScreen() {
  const { session, logout, isSubmitting, error, refreshSession } = useAuth()
  const [tasks, setTasks] = useState<Task[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [totalTasks, setTotalTasks] = useState<number | null>(null)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [assigneeInput, setAssigneeInput] = useState('')
  const [assigneeFilter, setAssigneeFilter] = useState('')
  const [dueAfter, setDueAfter] = useState('')
  const [dueBefore, setDueBefore] = useState('')
  const [reloadVersion, setReloadVersion] = useState(0)
  const [loadedQueryKey, setLoadedQueryKey] = useState('')
  const [taskError, setTaskError] = useState('')
  const [success, setSuccess] = useState('')
  const [isMutating, setIsMutating] = useState(false)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)

  const requestKey = JSON.stringify([
    search,
    statusFilter,
    priorityFilter,
    assigneeFilter.trim(),
    dueAfter,
    dueBefore,
    page,
    reloadVersion,
  ])
  const isLoading = loadedQueryKey !== requestKey

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim())
      setAssigneeFilter(assigneeInput.trim())
      setPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput, assigneeInput])

  useEffect(() => {
    const controller = new AbortController()
    const [
      querySearch,
      queryStatus,
      queryPriority,
      queryAssignee,
      queryDueAfter,
      queryDueBefore,
      queryPage,
    ] = JSON.parse(requestKey) as [string, string, string, string, string, string, number, number]

    getTasks({
      search: querySearch,
      status: queryStatus,
      priority: queryPriority,
      assignee: queryAssignee,
      dueAfter: queryDueAfter,
      dueBefore: queryDueBefore,
      page: queryPage,
      limit: 10,
    }, controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return
        if (Array.isArray(response)) {
          setTasks(response)
          setTotalTasks(null)
          setTotalPages(response.length > 0 ? 1 : 0)
        } else {
          setTasks(response.tasks)
          setTotalTasks(response.total)
          setTotalPages(response.totalPages)
          if (response.totalPages > 0 && page > response.totalPages) {
            setPage(response.totalPages)
          } else if (response.totalPages === 0 && page !== 1) {
            setPage(1)
          }
        }
        setTaskError('')
      })
      .catch((requestError: unknown) => {
        if (requestError instanceof DOMException && requestError.name === 'AbortError') {
          return
        }
        if (requestError instanceof ApiError && requestError.status === 401) {
          void refreshSession()
          return
        }
        setTaskError(getRequestError(requestError))
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadedQueryKey(requestKey)
        }
      })

    return () => controller.abort()
  }, [requestKey, page, refreshSession])

  const handleCreate = async (input: TaskUpdate) => {
    if (!input.title?.trim()) {
      setTaskError('Enter a task title.')
      return false
    }

    setIsMutating(true)
    setTaskError('')
    setSuccess('')
    try {
      await createTask({
        title: input.title.trim(),
        description: input.description?.trim() ?? '',
        assignee: input.assignee?.trim() ?? '',
        category: input.category?.trim() ?? '',
        priority: input.priority,
        status: input.status,
        dueDate: input.dueDate ?? '',
      })
      setReloadVersion((version) => version + 1)
      setShowCreateForm(false)
      setSuccess('Task created successfully.')
      return true
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 401) {
        await refreshSession()
        return false
      }
      setTaskError(getRequestError(requestError))
      return false
    } finally {
      setIsMutating(false)
    }
  }

  const handleUpdate = async (id: string, input: TaskUpdate) => {
    if (!input.title?.trim()) {
      setTaskError('Enter a task title.')
      return false
    }

    setIsMutating(true)
    setTaskError('')
    setSuccess('')
    try {
      await updateTask(id, {
        title: input.title.trim(),
        description: input.description?.trim() ?? '',
        assignee: input.assignee?.trim() ?? '',
        category: input.category?.trim() ?? '',
        priority: input.priority,
        status: input.status,
        dueDate: input.dueDate ?? '',
      })
      setReloadVersion((version) => version + 1)
      setEditingTask(null)
      setSuccess('Task updated successfully.')
      return true
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 401) {
        await refreshSession()
        return false
      }
      setTaskError(getRequestError(requestError))
      return false
    } finally {
      setIsMutating(false)
    }
  }

  const handleDelete = async (task: Task) => {
    if (!window.confirm(`Delete "${task.title}"?`)) return

    setIsMutating(true)
    setTaskError('')
    setSuccess('')
    try {
      await deleteTask(task.id)
      setTasks((currentTasks) => currentTasks.filter((item) => item.id !== task.id))
      setReloadVersion((version) => version + 1)
      setSuccess('Task deleted successfully.')
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 401) {
        await refreshSession()
        return
      }
      setTaskError(getRequestError(requestError))
    } finally {
      setIsMutating(false)
    }
  }

  const clearFilters = () => {
    setSearchInput('')
    setSearch('')
    setStatusFilter('')
    setPriorityFilter('')
    setAssigneeInput('')
    setAssigneeFilter('')
    setDueAfter('')
    setDueBefore('')
    setPage(1)
  }

  return (
    <main className="task-shell">
      <header className="task-header">
        <div>
          <h1 id="tasks-title">TaskFlow</h1>
          <p>
            Signed in as {session?.user?.name || session?.user?.email || 'TaskFlow user'}.
          </p>
        </div>
        <button type="button" onClick={() => void logout()} disabled={isSubmitting}>
          {isSubmitting ? 'Signing out...' : 'Sign out'}
        </button>
      </header>

      <section className="task-content" aria-labelledby="tasks-title">
        {error && <p className="form-error" role="alert">{error}</p>}
        {taskError && <p className="form-error" role="alert">{taskError}</p>}
        {success && <p className="form-success" role="status">{success}</p>}

        <div className="task-toolbar">
          <h2>Your tasks</h2>
          <button
            type="button"
            onClick={() => {
              setEditingTask(null)
              setShowCreateForm(true)
            }}
            disabled={isMutating}
          >
            Add task
          </button>
        </div>

        <form className="task-filters" onSubmit={(event) => event.preventDefault()}>
          <div className="search-field">
            <label htmlFor="task-search">Search tasks</label>
            <input
              id="task-search"
              type="search"
              placeholder="Search title or description"
              value={searchInput}
              onChange={(event) => {
                setSearchInput(event.target.value)
              }}
            />
          </div>
          <div>
            <label htmlFor="filter-status">Status</label>
            <select
              id="filter-status"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All statuses</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
          <div>
            <label htmlFor="filter-priority">Priority</label>
            <select
              id="filter-priority"
              value={priorityFilter}
              onChange={(event) => {
                setPriorityFilter(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All priorities</option>
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
            </select>
          </div>
          <div>
            <label htmlFor="filter-assignee">Assignee</label>
            <input
              id="filter-assignee"
              type="search"
              placeholder="Any assignee"
              value={assigneeInput}
              onChange={(event) => {
                setAssigneeInput(event.target.value)
              }}
            />
          </div>
          <div>
            <label htmlFor="filter-due-after">Due on or after</label>
            <input
              id="filter-due-after"
              type="date"
              value={dueAfter}
              onChange={(event) => {
                setDueAfter(event.target.value)
                setPage(1)
              }}
            />
          </div>
          <div>
            <label htmlFor="filter-due-before">Due on or before</label>
            <input
              id="filter-due-before"
              type="date"
              value={dueBefore}
              onChange={(event) => {
                setDueBefore(event.target.value)
                setPage(1)
              }}
            />
          </div>
          <button type="button" className="clear-filters" onClick={clearFilters}>
            Clear filters
          </button>
        </form>

        {showCreateForm && (
          <TaskForm
            title="Create task"
            submitLabel="Create task"
            isSubmitting={isMutating}
            onSubmit={handleCreate}
            onCancel={() => setShowCreateForm(false)}
          />
        )}

        {editingTask && (
          <TaskForm
            title="Edit task"
            submitLabel="Save changes"
            initialTask={editingTask}
            isSubmitting={isMutating}
            onSubmit={(input) => handleUpdate(editingTask.id, input)}
            onCancel={() => setEditingTask(null)}
          />
        )}

        {isLoading ? (
          <p role="status" className="status-message">Loading tasks...</p>
        ) : tasks.length === 0 ? (
          <p className="empty-state">
            {search || statusFilter || priorityFilter || assigneeFilter || dueAfter || dueBefore
              ? 'No tasks match your search or filters.'
              : 'You have no tasks yet. Add one to get started.'}
          </p>
        ) : (
          <div className="task-grid">
            {tasks.map((task) => (
              <article className="task-card" key={task.id}>
                <div className="task-card-heading">
                  <h3>{task.title}</h3>
                  <span className={`priority priority-${task.priority.toLowerCase()}`}>
                    {task.priority}
                  </span>
                </div>
                {task.description && <p>{task.description}</p>}
                <dl>
                  <div><dt>Status</dt><dd>{task.status}</dd></div>
                  {task.assignee && <div><dt>Assignee</dt><dd>{task.assignee}</dd></div>}
                  {task.category && <div><dt>Category</dt><dd>{task.category}</dd></div>}
                  {task.dueDate && <div><dt>Due</dt><dd>{task.dueDate.slice(0, 10)}</dd></div>}
                </dl>
                <div className="task-actions">
                  <button type="button" onClick={() => setEditingTask(task)} disabled={isMutating}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="danger-button"
                    onClick={() => void handleDelete(task)}
                    disabled={isMutating}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
        {!isLoading && totalTasks !== null && totalPages > 0 && (
          <nav className="pagination" aria-label="Task pages">
            <button type="button" onClick={() => setPage((current) => current - 1)} disabled={page <= 1 || totalPages === 0}>
              Previous
            </button>
            <span>
              Page {page} of {totalPages}
              {` · ${totalTasks} ${totalTasks === 1 ? 'task' : 'tasks'}`}
            </span>
            <button
              type="button"
              onClick={() => setPage((current) => current + 1)}
              disabled={page >= totalPages}
            >
              Next
            </button>
          </nav>
        )}
      </section>
    </main>
  )
}

interface TaskFormProps {
  title: string
  submitLabel: string
  initialTask?: Task
  isSubmitting: boolean
  onSubmit: (input: TaskUpdate) => Promise<boolean>
  onCancel: () => void
}

function TaskForm({
  title,
  submitLabel,
  initialTask,
  isSubmitting,
  onSubmit,
  onCancel,
}: TaskFormProps) {
  const [taskTitle, setTaskTitle] = useState(initialTask?.title ?? '')
  const [description, setDescription] = useState(initialTask?.description ?? '')
  const [assignee, setAssignee] = useState(initialTask?.assignee ?? '')
  const [category, setCategory] = useState(initialTask?.category ?? '')
  const [priority, setPriority] = useState<TaskPriority>(initialTask?.priority ?? 'Medium')
  const [status, setStatus] = useState<TaskStatus>(initialTask?.status ?? 'Pending')
  const [dueDate, setDueDate] = useState(
    initialTask?.dueDate ? initialTask.dueDate.slice(0, 10) : '',
  )
  const [validationError, setValidationError] = useState('')

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setValidationError('')

    if (!taskTitle.trim()) {
      setValidationError('Enter a task title.')
      return
    }
    if (taskTitle.trim().length > 200) {
      setValidationError('Task titles must contain 200 characters or fewer.')
      return
    }
    if (description.length > 5000) {
      setValidationError('Descriptions must contain 5,000 characters or fewer.')
      return
    }

    await onSubmit({
      title: taskTitle,
      description,
      assignee,
      category,
      priority,
      status,
      dueDate,
    })
  }

  return (
    <section className="task-form-card" aria-label={title}>
      <h2>{title}</h2>
      {validationError && <p className="form-error" role="alert">{validationError}</p>}
      <form onSubmit={handleSubmit}>
        <label htmlFor={`${title}-title`.replaceAll(' ', '-')}>Title</label>
        <input
          id={`${title}-title`.replaceAll(' ', '-')}
          value={taskTitle}
          onChange={(event) => setTaskTitle(event.target.value)}
          maxLength={200}
          required
        />

        <label htmlFor={`${title}-description`.replaceAll(' ', '-')}>Description</label>
        <textarea
          id={`${title}-description`.replaceAll(' ', '-')}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={5000}
          rows={4}
        />

        <div className="task-form-row">
          <div>
            <label htmlFor={`${title}-priority`.replaceAll(' ', '-')}>Priority</label>
            <select
              id={`${title}-priority`.replaceAll(' ', '-')}
              value={priority}
              onChange={(event) => setPriority(event.target.value as TaskPriority)}
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
            </select>
          </div>

          <div>
            <label htmlFor={`${title}-status`.replaceAll(' ', '-')}>Status</label>
            <select
              id={`${title}-status`.replaceAll(' ', '-')}
              value={status}
              onChange={(event) => setStatus(event.target.value as TaskStatus)}
            >
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
        </div>

        <div className="task-form-row">
          <div>
            <label htmlFor={`${title}-assignee`.replaceAll(' ', '-')}>Assignee</label>
            <input
              id={`${title}-assignee`.replaceAll(' ', '-')}
              value={assignee}
              onChange={(event) => setAssignee(event.target.value)}
              maxLength={120}
            />
          </div>

          <div>
            <label htmlFor={`${title}-category`.replaceAll(' ', '-')}>Category</label>
            <input
              id={`${title}-category`.replaceAll(' ', '-')}
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              maxLength={100}
            />
          </div>
        </div>

        <label htmlFor={`${title}-due-date`.replaceAll(' ', '-')}>Due date</label>
        <input
          id={`${title}-due-date`.replaceAll(' ', '-')}
          type="date"
          value={dueDate}
          onChange={(event) => setDueDate(event.target.value)}
        />

        <div className="task-form-actions">
          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : submitLabel}
          </button>
          <button type="button" className="secondary-button" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </button>
        </div>
      </form>
    </section>
  )
}

function getRequestError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.details.length > 0) {
      return error.details.map((detail) => detail.message).join(' ')
    }
    return error.message
  }
  return 'The task request could not be completed.'
}

export default App
