import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LuckyDrawProvider } from './context/LuckyDrawContext';
import { AdminPage } from './pages/AdminPage';
import { BingoPlayerPage } from './pages/BingoPlayerPage';
import { DisplayPage } from './pages/DisplayPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';

export function App() {
  return (
    <LuckyDrawProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/display" element={<DisplayPage />} />
          <Route path="/bingo" element={<BingoPlayerPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </LuckyDrawProvider>
  );
}

export default App;
