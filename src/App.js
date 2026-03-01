import { useState } from 'react';
import Auth from './components/Auth';
import Chat from './components/Chat';
import YouTubeChannelDownload from './components/YouTubeChannelDownload';
import './App.css';

const TABS = [
  { id: 'chat', label: 'Chat' },
  { id: 'youtube', label: 'YouTube Channel Download' },
];

function App() {
  const [user, setUser] = useState(() => localStorage.getItem('chatapp_user'));
  const [activeTab, setActiveTab] = useState('chat');

  const handleLogin = (username) => {
    localStorage.setItem('chatapp_user', username);
    setUser(username);
  };

  const handleLogout = () => {
    localStorage.removeItem('chatapp_user');
    setUser(null);
  };

  if (user) {
    return (
      <div className="app-with-tabs">
        <nav className="app-tabs">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`app-tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>
        <div className="app-tab-panel">
          {activeTab === 'chat' && <Chat username={user} onLogout={handleLogout} />}
          {activeTab === 'youtube' && <YouTubeChannelDownload username={user} onLogout={handleLogout} />}
        </div>
      </div>
    );
  }
  return <Auth onLogin={handleLogin} />;
}

export default App;
