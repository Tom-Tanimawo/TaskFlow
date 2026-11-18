export interface ApiErrorDetail {
  path?: string
  message: string
}

export interface ApiErrorBody {
  error?: {
    code?: string
    message?: string
    details?: ApiErrorDetail[]
  }
  message?: string
}
