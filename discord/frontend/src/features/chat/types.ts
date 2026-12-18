export interface Server {
    id: string;
    name: string;
    acronym: string;
    defaultChannelId: string;
}

export interface Channel {
    id: string;
    name: string;
    type: 'text' | 'voice' | 'dm';
    status?: 'online' | 'offline';
}

export interface Message {
  id: string;
  author: string;
  content: string;
  timestamp: string;
}