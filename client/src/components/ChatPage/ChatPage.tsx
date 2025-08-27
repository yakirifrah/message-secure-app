import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useMessages } from '../../contexts/MessageContext';
import { Message } from '../../types';
import styles from './ChatPage.module.css';

const ChatPage: React.FC = () => {
  const { user, logout } = useAuth();
  const { 
    messages, 
    sendMessage, 
    loadMessages, 
    isLoading, 
    error, 
    connectedUsers, 
    isConnected 
  } = useMessages();
  
  const [messageInput, setMessageInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!messageInput.trim() || isSending) return;

    const content = messageInput.trim();
    setMessageInput('');
    setIsSending(true);

    try {
      await sendMessage(content);
    } catch (error) {
      // Error is handled by MessageContext
      setMessageInput(content); // Restore message on error
    } finally {
      setIsSending(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage(e);
    }
  };

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);

    if (diffInHours < 24) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (diffInHours < 24 * 7) {
      return date.toLocaleDateString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' });
    } else {
      return date.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    }
  };

  const renderMessage = (message: Message) => {
    const isOwnMessage = message.userId === user?.id;
    
    return (
      <div
        key={message.id}
        className={`${styles.message} ${isOwnMessage ? styles.ownMessage : styles.otherMessage}`}
      >
        <div className={styles.messageContent}>
          {!isOwnMessage && (
            <div className={styles.messageAuthor}>{message.username}</div>
          )}
          <div className={styles.messageText}>{message.content}</div>
          <div className={styles.messageTime}>
            {formatTimestamp(message.timestamp)}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className={styles.chatPage}>
      {/* Header */}
      <header className={styles.chatHeader}>
        <div className={styles.headerLeft}>
          <h1 className={styles.appTitle}>Secure Chat</h1>
          <div className={styles.connectionStatus}>
            <div className={`${styles.statusIndicator} ${isConnected ? styles.connected : styles.disconnected}`} />
            <span className={styles.statusText}>
              {isConnected ? `${connectedUsers} users online` : 'Disconnected'}
            </span>
          </div>
        </div>
        
        <div className={styles.headerRight}>
          <span className={styles.username}>Welcome, {user?.username}</span>
          <button onClick={logout} className={styles.logoutButton}>
            Logout
          </button>
        </div>
      </header>

      {/* Messages Area */}
      <main className={styles.messagesContainer}>
        {error && (
          <div className={styles.errorBanner}>
            <span className={styles.errorIcon}>⚠️</span>
            {error}
          </div>
        )}

        <div className={styles.messagesList}>
          {isLoading && messages.length === 0 ? (
            <div className={styles.loadingMessages}>
              <div className={styles.loadingSpinner} />
              <span>Loading messages...</span>
            </div>
          ) : messages.length === 0 ? (
            <div className={styles.emptyState}>
              <div className={styles.emptyIcon}>💬</div>
              <h3>No messages yet</h3>
              <p>Start the conversation by sending a message below!</p>
            </div>
          ) : (
            <div className={styles.messages}>
              {messages.map(renderMessage)}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>
      </main>

      {/* Message Input */}
      <footer className={styles.messageInputContainer}>
        <form onSubmit={handleSendMessage} className={styles.messageForm}>
          <div className={styles.inputWrapper}>
            <textarea
              ref={inputRef}
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Type your message... (Press Enter to send, Shift+Enter for new line)"
              className={styles.messageInput}
              disabled={isSending || !isConnected}
              rows={1}
              maxLength={1000}
            />
            <button
              type="submit"
              disabled={!messageInput.trim() || isSending || !isConnected}
              className={styles.sendButton}
            >
              {isSending ? (
                <div className={styles.sendingSpinner} />
              ) : (
                <svg className={styles.sendIcon} viewBox="0 0 24 24" fill="currentColor">
                  <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
                </svg>
              )}
            </button>
          </div>
          <div className={styles.inputFooter}>
            <span className={styles.charCount}>
              {messageInput.length}/1000
            </span>
            {!isConnected && (
              <span className={styles.connectionWarning}>
                Reconnecting...
              </span>
            )}
          </div>
        </form>
      </footer>
    </div>
  );
};

export default ChatPage;
