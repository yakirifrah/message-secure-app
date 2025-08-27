import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { Message, MessageContextType, SSEMessage } from '../types';
import apiClient from '../utils/api';
import { useAuth } from './AuthContext';

const MessageContext = createContext<MessageContextType | undefined>(undefined);

export const useMessages = (): MessageContextType => {
  const context = useContext(MessageContext);
  if (!context) {
    throw new Error('useMessages must be used within a MessageProvider');
  }
  return context;
};

interface MessageProviderProps {
  children: ReactNode;
}

export const MessageProvider: React.FC<MessageProviderProps> = ({ children }) => {
  const { token, user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connectedUsers, setConnectedUsers] = useState(0);
  const [isConnected, setIsConnected] = useState(false);
  const [eventSource, setEventSource] = useState<EventSource | null>(null);

  // Load initial messages
  const loadMessages = useCallback(async (page: number = 1) => {
    if (!token) return;

    setIsLoading(true);
    setError(null);

    try {
      const response = await apiClient.getMessages(page);
      if (page === 1) {
        setMessages(response.messages);
      } else {
        setMessages(prev => [...prev, ...response.messages]);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to load messages';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  // Send a new message
  const sendMessage = useCallback(async (content: string) => {
    if (!token || !content.trim()) return;

    try {
      await apiClient.sendMessage(content.trim());
      // Message will be received via SSE, so we don't need to update state here
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to send message';
      setError(errorMessage);
      throw error;
    }
  }, [token]);

  // Set up SSE connection
  useEffect(() => {
    if (!token || !user) {
      return;
    }

    const connectSSE = () => {
      try {
        // Create SSE connection with token as query parameter (EventSource limitation)
        const sseUrl = `${process.env.REACT_APP_API_URL || 'http://localhost:3001/api'}/messages/stream?token=${token}`;
        const es = new EventSource(sseUrl);

        es.onopen = () => {
          console.log('SSE connection opened');
          setIsConnected(true);
          setError(null);
        };

        es.onmessage = (event) => {
          try {
            const sseMessage: SSEMessage = JSON.parse(event.data);
            
            switch (sseMessage.type) {
              case 'message':
                const newMessage = sseMessage.data as Message;
                setMessages(prev => [newMessage, ...prev]);
                break;
              
              case 'user_joined':
                console.log('User joined:', sseMessage.data);
                break;
              
              case 'user_left':
                console.log('User left:', sseMessage.data);
                break;
              
              case 'ping':
                // Heartbeat - no action needed
                break;
              
              default:
                console.log('Unknown SSE message type:', sseMessage.type);
            }
          } catch (error) {
            console.error('Error parsing SSE message:', error);
          }
        };

        es.onerror = (error) => {
          console.error('SSE connection error:', error);
          setIsConnected(false);
          setError('Connection lost. Attempting to reconnect...');
          
          // Close current connection
          es.close();
          
          // Attempt to reconnect after a delay
          setTimeout(() => {
            if (token && user) {
              connectSSE();
            }
          }, 3000);
        };

        setEventSource(es);

        return es;
      } catch (error) {
        console.error('Failed to create SSE connection:', error);
        setError('Failed to establish real-time connection');
        return null;
      }
    };

    const es = connectSSE();

    // Load initial messages
    loadMessages();

    // Get initial stats
    const loadStats = async () => {
      try {
        const stats = await apiClient.getStats();
        setConnectedUsers(stats.connectedUsers);
      } catch (error) {
        console.error('Failed to load stats:', error);
      }
    };
    loadStats();

    // Cleanup function
    return () => {
      if (es) {
        es.close();
      }
    };
  }, [token, user, loadMessages]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (eventSource) {
        eventSource.close();
      }
    };
  }, [eventSource]);

  const value: MessageContextType = {
    messages,
    sendMessage,
    loadMessages,
    isLoading,
    error,
    connectedUsers,
    isConnected,
  };

  return (
    <MessageContext.Provider value={value}>
      {children}
    </MessageContext.Provider>
  );
};
