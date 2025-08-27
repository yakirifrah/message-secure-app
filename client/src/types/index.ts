export interface User {
  id: string;
  username: string;
}

export interface Message {
  id: string;
  userId: string;
  username: string;
  content: string; // decrypted content
  timestamp: string;
}

export interface AuthResponse {
  message: string;
  token: string;
  user: User;
}

export interface MessageResponse {
  messages: Message[];
  pagination: {
    currentPage: number;
    totalPages: number;
    totalMessages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

export interface SSEMessage {
  type: 'message' | 'user_joined' | 'user_left' | 'ping';
  data?: any;
  timestamp: string;
}

export interface ApiError {
  error: string;
}

export interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string) => Promise<void>;
  logout: () => void;
  isLoading: boolean;
  error: string | null;
}

export interface MessageContextType {
  messages: Message[];
  sendMessage: (content: string) => Promise<void>;
  loadMessages: (page?: number) => Promise<void>;
  isLoading: boolean;
  error: string | null;
  connectedUsers: number;
  isConnected: boolean;
}

export interface EncryptionKeys {
  publicKey: string;
}
