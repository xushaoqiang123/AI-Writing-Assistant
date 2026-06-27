const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'

interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: { code: string; message: string }
}

class ApiClient {
  private getToken(): string | null {
    if (typeof window === 'undefined') return null
    return localStorage.getItem('accessToken')
  }

  private async request<T>(
    path: string,
    options: RequestInit = {},
  ): Promise<ApiResponse<T>> {
    const token = this.getToken()
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    }

    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }

    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    })

    // Handle 401 — try refresh token
    if (res.status === 401 && token) {
      const refreshToken = localStorage.getItem('refreshToken')
      if (refreshToken) {
        const refreshRes = await fetch(`${API_BASE}/api/auth/refresh`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${refreshToken}`,
          },
        })

        if (refreshRes.ok) {
          const refreshData = await refreshRes.json()
          if (refreshData.success) {
            localStorage.setItem('accessToken', refreshData.data.accessToken)
            headers['Authorization'] = `Bearer ${refreshData.data.accessToken}`
            // Retry original request
            const retryRes = await fetch(`${API_BASE}${path}`, {
              ...options,
              headers,
            })
            return retryRes.json() as Promise<ApiResponse<T>>
          }
        }

        // Refresh failed — force logout
        localStorage.clear()
        if (typeof window !== 'undefined') {
          window.location.href = '/zh-CN/login'
        }
      }
    }

    return res.json() as Promise<ApiResponse<T>>
  }

  get<T>(path: string) {
    return this.request<T>(path)
  }

  post<T>(path: string, body?: unknown) {
    return this.request<T>(path, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    })
  }

  put<T>(path: string, body?: unknown) {
    return this.request<T>(path, {
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    })
  }

  patch<T>(path: string, body: unknown) {
    return this.request<T>(path, {
      method: 'PATCH',
      body: JSON.stringify(body),
    })
  }

  delete<T>(path: string) {
    return this.request<T>(path, { method: 'DELETE' })
  }
}

export const api = new ApiClient()
