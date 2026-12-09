import {
  BellRing,
  Bot,
  Code2,
  Cpu,
  FolderKanban,
  Fingerprint,
  Gauge,
  History,
  LayoutDashboard,
  MemoryStick,
  MessagesSquare,
  Radio,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  group: 'core' | 'knowledge' | 'system';
  short?: string;
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', short: 'Home', icon: LayoutDashboard, group: 'core' },
  { to: '/assistant', label: 'Assistant', short: 'Chat', icon: MessagesSquare, group: 'core' },
  { to: '/agent', label: 'Autonomous Agent', short: 'Agent', icon: Bot, group: 'core' },
  { to: '/visual', label: 'Visual Hub', short: 'Visual', icon: Sparkles, group: 'core' },
  { to: '/memory', label: 'Memory', icon: MemoryStick, group: 'knowledge' },
  { to: '/projects', label: 'Projects', icon: FolderKanban, group: 'knowledge' },
  { to: '/history', label: 'Conversations', icon: History, group: 'knowledge' },
  { to: '/skills', label: 'Skills', icon: Wrench, group: 'knowledge' },
  { to: '/character', label: 'Character', icon: Fingerprint, group: 'knowledge' },
  { to: '/live', label: 'Live Info', icon: Radio, group: 'system' },
  { to: '/devices', label: 'Devices', icon: Smartphone, group: 'system' },
  { to: '/developer', label: 'Developer Studio', icon: Code2, group: 'system' },
  { to: '/reminders', label: 'Reminders', icon: BellRing, group: 'system' },
  { to: '/security', label: 'Security Center', icon: ShieldCheck, group: 'system' },
  { to: '/settings', label: 'Settings', icon: Settings, group: 'system' },
];

export const MOBILE_PRIMARY = ['/', '/assistant', '/visual', '/agent'];

export const GROUP_LABELS: Record<NavItem['group'], string> = {
  core: 'Workspace',
  knowledge: 'Knowledge',
  system: 'System',
};

export const ROUTE_META: Record<string, { title: string; subtitle: string; icon: LucideIcon }> = {
  '/': { title: 'Command Deck', subtitle: 'Holographic assistant overview', icon: LayoutDashboard },
  '/assistant': { title: 'Assistant', subtitle: 'Bilingual conversation with voice', icon: MessagesSquare },
  '/agent': { title: 'Autonomous Agent', subtitle: 'Plan, execute, verify', icon: Bot },
  '/visual': { title: 'Visual Hub', subtitle: 'Vision, generation, documents, code', icon: Sparkles },
  '/memory': { title: 'Memory Core', subtitle: 'Local, searchable, deletable', icon: MemoryStick },
  '/projects': { title: 'Projects', subtitle: 'Workspaces kept on this device', icon: FolderKanban },
  '/history': { title: 'Conversations', subtitle: 'Everything stays local', icon: History },
  '/skills': { title: 'Skills', subtitle: 'Real capabilities and their permissions', icon: Wrench },
  '/character': { title: 'Character', subtitle: 'Persona, voice and avatar behaviour', icon: Fingerprint },
  '/live': { title: 'Live Information', subtitle: 'Clock and open weather data', icon: Radio },
  '/devices': { title: 'Devices & Control', subtitle: 'What this platform can actually do', icon: Smartphone },
  '/developer': { title: 'Developer Studio', subtitle: 'Models, usage, performance, logs', icon: Code2 },
  '/reminders': { title: 'Reminders', subtitle: 'Local scheduled reminders', icon: BellRing },
  '/security': { title: 'Security Center', subtitle: 'Key vault, permissions, audit trail', icon: ShieldCheck },
  '/settings': { title: 'Settings', subtitle: 'Provider, voice, privacy, backup', icon: Settings },
};

export const EXTRA_ICONS = { Gauge, Cpu };
