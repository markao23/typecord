// src/features/chat/mockData.ts
import { type Channel, type Server } from './types';

export const MOCK_SERVERS: Server[] = [
  { id: '101', name: 'React Brasil', acronym: 'RB', defaultChannelId: 'geral' },
  { id: '102', name: 'TypeScript Club', acronym: 'TS', defaultChannelId: 'duvidas' },
];

export const MOCK_DMS: Channel[] = [
  { id: 'dm-1', name: 'Ana Silva', type: 'dm', status: 'online' },
  { id: 'dm-2', name: 'Carlos Dev', type: 'dm', status: 'offline' },
];

export const MOCK_SERVER_CHANNELS: Record<string, Channel[]> = {
  '101': [
    { id: 'geral', name: 'geral', type: 'text' },
    { id: 'react-router', name: 'react-router', type: 'text' },
  ],
  '102': [
    { id: 'duvidas', name: 'duvidas', type: 'text' },
    { id: 'projetos', name: 'projetos', type: 'text' },
  ],
};