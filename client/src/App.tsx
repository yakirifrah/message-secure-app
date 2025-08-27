import React from 'react';
import { AuthProvider } from './contexts/AuthContext';
import { MessageProvider } from './contexts/MessageContext';
import AuthPage from './components/AuthPage/AuthPage';
import ChatPage from './components/ChatPage/ChatPage';
import { useAuth } from './contexts/AuthContext';
import './App.module.css';

const AppContent: React.FC = () => {
  const { user } = useAuth();

  return (
    <div className="app">
      {user ? (
        <MessageProvider>
          <ChatPage />
        </MessageProvider>
      ) : (
        <AuthPage />
      )}
    </div>
  );
};

const App: React.FC = () => {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
};

export default App;
