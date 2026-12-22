/** Servidor real (canais e mensagens no backend). Os outros da barra ainda são mock. */
export const TYPECORD_SERVER_ID = 'typecord';
export const DEFAULT_CHANNEL = 'geral';

export const PATHS = {
    LOGIN: '/login',
    REGISTER: '/register',
    CHANNELS: '/channels',
    ME: '/channels/@me',
    DM: (channelId: string) => `/channels/@me/${channelId}`,
    SERVER_CHANNEL: (serverId: string, channelId: string) => `/channels/${serverId}/${channelId}`,
    /** Canal do chat real, pelo nome (ex.: `/channels/typecord/geral`). */
    CHAT: (channelName: string = DEFAULT_CHANNEL) => `/channels/${TYPECORD_SERVER_ID}/${channelName}`,
} as const;
