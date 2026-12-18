export const PATHS = {
    LOGIN: '/login',
    CHANNELS: '/channels',
    ME: '/channels/@me',
    DM: (channelId: string) => `/channels/@me/${channelId}`,
    SERVER_CHANNEL: (serverId: string, channelId: string) => `/channels/${serverId}/${channelId}`,
} as const;