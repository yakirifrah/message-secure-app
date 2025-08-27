import { AuthResponse, MessageResponse, ApiError, EncryptionKeys } from '../types';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';

class ApiClient {
  private baseURL: string;
  private token: string | null = null;

  constructor(baseURL: string) {
    this.baseURL = baseURL;
    this.token = localStorage.getItem('token');
  }

  setToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem('token', token);
    } else {
      localStorage.removeItem('token');
    }
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseURL}${endpoint}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const config: RequestInit = {
      ...options,
      headers,
    };

    try {
      const response = await fetch(url, config);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `HTTP error! status: ${response.status}`);
      }

      return data;
    } catch (error) {
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('Network error occurred');
    }
  }

  // Auth endpoints
  async login(username: string, password: string): Promise<AuthResponse> {
    return this.request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  }

  async register(username: string, password: string): Promise<AuthResponse> {
    return this.request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  }

  // Message endpoints
  async getPublicKey(): Promise<EncryptionKeys> {
    return this.request<EncryptionKeys>('/messages/public-key');
  }

  async sendMessage(content: string): Promise<{ message: string; data: any }> {
    return this.request<{ message: string; data: any }>('/messages', {
      method: 'POST',
      body: JSON.stringify({ content }),
    });
  }

  async getMessages(page: number = 1, limit: number = 50): Promise<MessageResponse> {
    return this.request<MessageResponse>(`/messages?page=${page}&limit=${limit}`);
  }

  async getStats(): Promise<{ connectedUsers: number; clients: any[] }> {
    return this.request<{ connectedUsers: number; clients: any[] }>('/messages/stats');
  }

  // SSE connection
  createEventSource(endpoint: string): EventSource {
    const url = `${this.baseURL}${endpoint}`;
    const eventSource = new EventSource(url);
    
    // Add authorization header for SSE (this is a limitation of EventSource)
    // We'll handle auth via query params or cookies in production
    return eventSource;
  }

  // Health check
  async healthCheck(): Promise<any> {
    const url = this.baseURL.replace('/api', '/health');
    return fetch(url).then(res => res.json());
  }
}

export const apiClient = new ApiClient(API_BASE_URL);
export default apiClient;
