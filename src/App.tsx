import { Route, Routes } from 'react-router-dom';
import AppShell from './components/AppShell';
import { ConfirmProvider } from './components/ui/ConfirmProvider';
import Dashboard from './pages/Dashboard';
import AssistantPage from './pages/Assistant';
import AgentPage from './pages/Agent';
import VisualHub from './pages/VisualHub';
import MemoryPage from './pages/Memory';
import ProjectsPage from './pages/Projects';
import HistoryPage from './pages/History';
import SkillsPage from './pages/Skills';
import CharacterPage from './pages/Character';
import LivePage from './pages/Live';
import DevicesPage from './pages/Devices';
import DeveloperPage from './pages/Developer';
import SecurityPage from './pages/Security';
import RemindersPage from './pages/Reminders';
import SettingsPage from './pages/Settings';
import NotFound from './pages/NotFound';

export default function App() {
  return (
    <ConfirmProvider>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/assistant" element={<AssistantPage />} />
          <Route path="/agent" element={<AgentPage />} />
          <Route path="/visual" element={<VisualHub />} />
          <Route path="/memory" element={<MemoryPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/skills" element={<SkillsPage />} />
          <Route path="/character" element={<CharacterPage />} />
          <Route path="/live" element={<LivePage />} />
          <Route path="/devices" element={<DevicesPage />} />
          <Route path="/developer" element={<DeveloperPage />} />
          <Route path="/reminders" element={<RemindersPage />} />
          <Route path="/security" element={<SecurityPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </ConfirmProvider>
  );
}
