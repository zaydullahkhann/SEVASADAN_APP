import { getApiBaseUrl, API_CONFIG } from './apiConfig';

export interface ApiResponse<T = any> {
  status: 'success' | 'error' | 'fail';
  data?: T;
  message?: string;
  code?: string;
  error?: any;
}

export class ApiError extends Error {
  public statusCode: number;
  public errorCode?: string;
  public responseData?: any;

  constructor(message: string, statusCode: number = 500, errorCode?: string, responseData?: any) {
    const cleanMsg = typeof message === 'string' && message.trim() ? message : 'An unexpected error occurred.';
    super(cleanMsg);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.responseData = responseData;
  }
}

/**
 * Extracts a human-readable string message from any backend error payload structure:
 * 1. { error: { message: "..." } } (Standard backend format)
 * 2. { message: "..." }
 * 3. { error: "..." }
 * 4. { errors: [ { message: "..." } ] } (Express-validator format)
 * 5. { data: { message: "..." } }
 */
export function extractErrorMessage(responseBody: any, status: number = 500): string {
  if (!responseBody) {
    return `Request failed with status ${status}`;
  }
  if (typeof responseBody === 'string') {
    return responseBody;
  }
  if (typeof responseBody === 'object') {
    // 1. Backend standard { error: { message, code } }
    if (responseBody.error) {
      if (typeof responseBody.error === 'string' && responseBody.error.trim()) {
        return responseBody.error;
      }
      if (
        typeof responseBody.error === 'object' &&
        typeof responseBody.error.message === 'string' &&
        responseBody.error.message.trim()
      ) {
        return responseBody.error.message;
      }
    }
    // 2. Standard { message: "..." }
    if (typeof responseBody.message === 'string' && responseBody.message.trim()) {
      return responseBody.message;
    }
    // 3. Validation errors array
    if (Array.isArray(responseBody.errors) && responseBody.errors.length > 0) {
      const first = responseBody.errors[0];
      if (typeof first === 'string' && first.trim()) return first;
      if (typeof first?.message === 'string' && first.message.trim()) return first.message;
      if (typeof first?.msg === 'string' && first.msg.trim()) return first.msg;
    }
    // 4. Nested data message { data: { message: "..." } }
    if (responseBody.data && typeof responseBody.data.message === 'string' && responseBody.data.message.trim()) {
      return responseBody.data.message;
    }
  }
  return `Request failed with status ${status}`;
}

export function extractErrorCode(responseBody: any, status: number = 500): string {
  if (responseBody && typeof responseBody === 'object') {
    if (typeof responseBody.error?.code === 'string') return responseBody.error.code;
    if (typeof responseBody.code === 'string') return responseBody.code;
    if (typeof responseBody.errorCode === 'string') return responseBody.errorCode;
  }
  return `HTTP_${status}`;
}

export type ApiLoadingListener = (
  isLoading: boolean,
  activeCount: number,
  endpoint?: string,
  method?: string
) => void;

class ApiClient {
  private token: string | null = null;
  private refreshToken: string | null = null;
  private onUnauthorizedCallback: ((msg?: string) => void) | null = null;
  private onTokenRefreshedCallback: ((accessToken: string, refreshToken: string) => Promise<void> | void) | null = null;

  private isRefreshing: boolean = false;
  private refreshSubscribers: Array<(token: string | null) => void> = [];

  private activeRequests: number = 0;
  private loadingListeners: Set<ApiLoadingListener> = new Set();

  public onLoadingChange(listener: ApiLoadingListener): () => void {
    this.loadingListeners.add(listener);
    // Notify immediate initial state
    try {
      listener(this.activeRequests > 0, this.activeRequests);
    } catch {}
    return () => {
      this.loadingListeners.delete(listener);
    };
  }

  public getActiveRequestsCount(): number {
    return this.activeRequests;
  }

  public isBusy(): boolean {
    return this.activeRequests > 0;
  }

  private notifyLoading(endpoint?: string, method?: string) {
    const isLoading = this.activeRequests > 0;
    this.loadingListeners.forEach((listener) => {
      try {
        listener(isLoading, this.activeRequests, endpoint, method);
      } catch (err) {
        console.error('[API_LOADING_LISTENER_ERR]', err);
      }
    });
  }

  public setToken(token: string | null) {
    this.token = token;
  }

  public getToken(): string | null {
    return this.token;
  }

  public setRefreshToken(refreshToken: string | null) {
    this.refreshToken = refreshToken;
  }

  public getRefreshToken(): string | null {
    return this.refreshToken;
  }

  public setOnUnauthorized(callback: (msg?: string) => void) {
    this.onUnauthorizedCallback = callback;
  }

  public setOnTokenRefreshed(callback: (accessToken: string, refreshToken: string) => Promise<void> | void) {
    this.onTokenRefreshedCallback = callback;
  }

  private onRefreshed(token: string | null) {
    this.refreshSubscribers.forEach((callback) => callback(token));
    this.refreshSubscribers = [];
  }

  private addRefreshSubscriber(callback: (token: string | null) => void) {
    this.refreshSubscribers.push(callback);
  }

  /**
   * Attempt to refresh the access token using the 7-day refresh token.
   */
  private async performTokenRefresh(): Promise<string | null> {
    if (!this.refreshToken) {
      return null;
    }

    const baseUrl = getApiBaseUrl();
    const url = `${baseUrl}/auth/refresh`;

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ refreshToken: this.refreshToken }),
      });

      if (!res.ok) {
        return null;
      }

      const body = await res.json();
      const newAccessToken = body?.data?.accessToken || body?.accessToken;
      const newRefreshToken = body?.data?.refreshToken || body?.refreshToken || this.refreshToken;

      if (newAccessToken) {
        this.token = newAccessToken;
        if (newRefreshToken) {
          this.refreshToken = newRefreshToken;
        }

        if (this.onTokenRefreshedCallback) {
          try {
            await this.onTokenRefreshedCallback(newAccessToken, newRefreshToken);
          } catch (persistErr) {
            console.log('[API_CLIENT] Token persist callback error:', persistErr);
          }
        }
        return newAccessToken;
      }

      return null;
    } catch (err) {
      console.log('[API_CLIENT] Refresh token network error:', err);
      return null;
    }
  }

  /**
   * Core request executor with automatic 15-minute access token refresh,
   * 7-day refresh token validation, and error translation.
   */
  public async request<T = any>(
    endpoint: string,
    options: RequestInit = {},
    isRetry: boolean = false
  ): Promise<T> {
    const baseUrl = getApiBaseUrl();
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const url = `${baseUrl}${cleanEndpoint}`;
    const method = (options.method || 'GET').toUpperCase();

    const headers: Record<string, string> = {
      ...(options.headers as Record<string, string> || {}),
    };

    // Attach Content-Type if body is not FormData
    if (!(options.body instanceof FormData) && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    if (!headers['Accept']) {
      headers['Accept'] = 'application/json';
    }

    // Attach Bearer Token if available (always prefer current active token)
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), API_CONFIG.TIMEOUT_MS);

    this.activeRequests++;
    this.notifyLoading(cleanEndpoint, method);

    try {
      const response = await fetch(url, {
        ...options,
        headers,
        signal: controller.signal as any,
      });

      clearTimeout(timeoutId);

      const contentType = response.headers.get('content-type') || '';
      let responseBody: any = null;

      if (contentType.includes('application/json')) {
        responseBody = await response.json();
      } else {
        responseBody = await response.text();
      }

      if (!response.ok) {
        const errorMessage = extractErrorMessage(responseBody, response.status);
        const errorCode = extractErrorCode(responseBody, response.status);

        // Handle 401 Unauthorized (Access token expired after 15 minutes)
        if (response.status === 401) {
          const isAuthEndpoint =
            cleanEndpoint.includes('/auth/login') ||
            cleanEndpoint.includes('/auth/refresh') ||
            cleanEndpoint.includes('/auth/patient/verify-otp') ||
            cleanEndpoint.includes('/auth/logout');

          // If not an auth endpoint, not already a retry, and we have a refreshToken
          if (!isAuthEndpoint && !isRetry && this.refreshToken) {
            if (!this.isRefreshing) {
              this.isRefreshing = true;
              const newToken = await this.performTokenRefresh();
              this.isRefreshing = false;

              if (newToken) {
                this.onRefreshed(newToken);
                // Retry this request with the new access token
                const retryOptions: RequestInit = {
                  ...options,
                  headers: {
                    ...(options.headers as Record<string, string> || {}),
                    Authorization: `Bearer ${newToken}`,
                  },
                };
                return this.request<T>(endpoint, retryOptions, true);
              } else {
                // Refresh token (7-day) has expired or was revoked
                this.onRefreshed(null);
                this.token = null;
                this.refreshToken = null;
                if (this.onUnauthorizedCallback) {
                  this.onUnauthorizedCallback(
                    'Your session has expired. Please log in again.'
                  );
                }
              }
            } else {
              // Wait for the ongoing refresh to complete
              return new Promise<T>((resolve, reject) => {
                this.addRefreshSubscriber(async (newToken) => {
                  if (newToken) {
                    try {
                      const retryOptions: RequestInit = {
                        ...options,
                        headers: {
                          ...(options.headers as Record<string, string> || {}),
                          Authorization: `Bearer ${newToken}`,
                        },
                      };
                      const retryRes = await this.request<T>(endpoint, retryOptions, true);
                      resolve(retryRes);
                    } catch (retryErr) {
                      reject(retryErr);
                    }
                  } else {
                    reject(
                      new ApiError(
                        'Your session has expired. Please log in again.',
                        401,
                        'UNAUTHORIZED'
                      )
                    );
                  }
                });
              });
            }
          } else if (isAuthEndpoint || isRetry || !this.refreshToken) {
            // Unrecoverable 401 -> Session expired / invalid
            if (this.onUnauthorizedCallback) {
              this.onUnauthorizedCallback(errorMessage);
            }
          }
        }

        throw new ApiError(errorMessage, response.status, errorCode, responseBody);
      }

      // If wrapped in standard JSend { status: 'success', data: ... }
      if (
        responseBody &&
        typeof responseBody === 'object' &&
        'data' in responseBody &&
        (responseBody.status === 'success' || responseBody.status === undefined)
      ) {
        return responseBody.data as T;
      }

      return responseBody as T;
    } catch (error: any) {
      clearTimeout(timeoutId);

      if (error.name === 'AbortError') {
        throw new ApiError(
          'Network request timed out. Please check your connection and server status.',
          408,
          'TIMEOUT'
        );
      }

      if (error instanceof ApiError) {
        throw error;
      }

      // Network unreachable / Server offline
      throw new ApiError(
        error.message || 'Unable to connect to the backend server. Please verify network.',
        0,
        'NETWORK_ERROR'
      );
    } finally {
      clearTimeout(timeoutId);
      this.activeRequests = Math.max(0, this.activeRequests - 1);
      this.notifyLoading(cleanEndpoint, method);
    }
  }

  public get<T = any>(endpoint: string, headers?: Record<string, string>): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'GET',
      headers,
    });
  }

  public post<T = any>(endpoint: string, body?: any, headers?: Record<string, string>): Promise<T> {
    const isFormData = body instanceof FormData;
    return this.request<T>(endpoint, {
      method: 'POST',
      headers,
      body: (isFormData ? body : JSON.stringify(body)) as any,
    });
  }

  public put<T = any>(endpoint: string, body?: any, headers?: Record<string, string>): Promise<T> {
    const isFormData = body instanceof FormData;
    return this.request<T>(endpoint, {
      method: 'PUT',
      headers,
      body: (isFormData ? body : JSON.stringify(body)) as any,
    });
  }

  public patch<T = any>(endpoint: string, body?: any, headers?: Record<string, string>): Promise<T> {
    const isFormData = body instanceof FormData;
    return this.request<T>(endpoint, {
      method: 'PATCH',
      headers,
      body: (isFormData ? body : JSON.stringify(body)) as any,
    });
  }

  public delete<T = any>(endpoint: string, headers?: Record<string, string>): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'DELETE',
      headers,
    });
  }
}

export const apiClient = new ApiClient();
