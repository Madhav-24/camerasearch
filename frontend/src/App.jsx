import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { SettingsProvider } from './context/SettingsContext';
import { CameraProvider } from './context/CameraContext';
import { Header } from './components/Header';
import { Dashboard } from './pages/Dashboard';
import { CameraViewer } from './pages/CameraViewer';
import { Settings } from './pages/Settings';
import { LogsPage } from './pages/LogsPage';

function App() {
  return (
    <Router>
      <SettingsProvider>
        <CameraProvider>
          <div className="flex flex-col min-h-screen bg-[#070a13] text-slate-100 selection:bg-indigo-500 selection:text-white">
            <Header />
            <main className="flex-1">
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/camera/:id" element={<CameraViewer />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/logs" element={<LogsPage />} />
              </Routes>
            </main>
          </div>
        </CameraProvider>
      </SettingsProvider>
    </Router>
  );
}

export default App;
