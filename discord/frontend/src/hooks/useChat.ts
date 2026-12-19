import { useCallback, useEffect, useReducer, useRef } from "react";
import { ApiError } from "../services/api";
import * as chatApi from "../services/chat";
import type { Channel, ChatMessage } from "../services/chat";
import { connectSocket } from "../services/socket";
import { DEFAULT_CHANNEL } from "../routes/paths";

/** Tamanho da página de histórico do backend: veio cheia = pode haver mais. */
const HISTORY_PAGE = 50;

export type ConnectionStatus = "connecting" | "online" | "offline";

interface ChatState {
  channels: Channel[];
  activeId: string | null;
  /** Mensagens já carregadas por canal (undefined = ainda não carregou). */
  messages: Record<string, ChatMessage[] | undefined>;
  hasMore: Record<string, boolean>;
  unread: Record<string, boolean>;
  status: ConnectionStatus;
}

type Action =
  | { type: "channels"; channels: Channel[]; preferred: string }
  | { type: "channel-added"; channel: Channel }
  | { type: "select"; id: string }
  | { type: "history"; channelId: string; messages: ChatMessage[]; older: boolean }
  | { type: "message"; message: ChatMessage }
  | { type: "status"; status: ConnectionStatus };

const byId = (a: ChatMessage, b: ChatMessage) => Number(a.id) - Number(b.id);

/** Junta listas de mensagens sem repetir (a própria mensagem chega pela API e pelo socket). */
function merge(current: ChatMessage[] = [], incoming: ChatMessage[]): ChatMessage[] {
  const seen = new Set(current.map((m) => m.id));
  const added = incoming.filter((m) => !seen.has(m.id));
  return added.length ? [...current, ...added].sort(byId) : current;
}

function reducer(state: ChatState, action: Action): ChatState {
  switch (action.type) {
    case "channels": {
      const activeStillExists = action.channels.some((c) => c.id === state.activeId);
      const fallback =
        action.channels.find((c) => c.name === action.preferred) ??
        action.channels.find((c) => c.name === DEFAULT_CHANNEL) ??
        action.channels[0];
      return {
        ...state,
        channels: action.channels,
        activeId: activeStillExists ? state.activeId : (fallback?.id ?? null),
      };
    }
    case "channel-added":
      if (state.channels.some((c) => c.id === action.channel.id)) return state;
      return { ...state, channels: [...state.channels, action.channel] };
    case "select":
      return { ...state, activeId: action.id, unread: { ...state.unread, [action.id]: false } };
    case "history":
      return {
        ...state,
        messages: {
          ...state.messages,
          [action.channelId]: merge(state.messages[action.channelId], action.messages),
        },
        hasMore: action.older || state.messages[action.channelId] === undefined
          ? { ...state.hasMore, [action.channelId]: action.messages.length === HISTORY_PAGE }
          : state.hasMore,
      };
    case "message": {
      const { channelId } = action.message;
      const loaded = state.messages[channelId];
      return {
        ...state,
        // Canal ainda não aberto: o histórico traz a mensagem quando abrir.
        messages: loaded
          ? { ...state.messages, [channelId]: merge(loaded, [action.message]) }
          : state.messages,
        unread:
          channelId === state.activeId ? state.unread : { ...state.unread, [channelId]: true },
      };
    }
    case "status":
      return { ...state, status: action.status };
  }
}

const initialState: ChatState = {
  channels: [],
  activeId: null,
  messages: {},
  hasMore: {},
  unread: {},
  status: "connecting",
};

/**
 * Estado do chat: canais, histórico e mensagens em tempo real.
 * `activeName` é o canal aberto (vem da URL); se não existir, abre o `#geral`.
 * `onUnauthorized` é chamado se o token deixar de valer (ex.: servidor reiniciou).
 */
export function useChat(token: string, onUnauthorized: () => void, activeName: string) {
  const [state, dispatch] = useReducer(reducer, initialState);

  const activeIdRef = useRef<string | null>(null);
  const activeNameRef = useRef(activeName);
  const onUnauthorizedRef = useRef(onUnauthorized);
  useEffect(() => {
    activeIdRef.current = state.activeId;
    activeNameRef.current = activeName;
    onUnauthorizedRef.current = onUnauthorized;
  });

  const handleError = useCallback((err: unknown) => {
    if (err instanceof ApiError && err.status === 401) onUnauthorizedRef.current();
    throw err;
  }, []);

  const loadHistory = useCallback(
    async (channelId: string, before?: string) => {
      const messages = await chatApi.listMessages(token, channelId, before).catch(handleError);
      dispatch({ type: "history", channelId, messages, older: Boolean(before) });
    },
    [token, handleError],
  );

  const loadChannels = useCallback(async () => {
    const channels = await chatApi.listChannels(token).catch(handleError);
    dispatch({ type: "channels", channels, preferred: activeNameRef.current });
  }, [token, handleError]);

  // Conexão em tempo real.
  useEffect(() => {
    const socket = connectSocket(token);
    let connectedBefore = false;

    socket.on("connect", () => {
      dispatch({ type: "status", status: "online" });
      // Ao reconectar, busca o que chegou enquanto a conexão estava fora.
      if (connectedBefore) {
        void loadChannels().catch(() => {});
        if (activeIdRef.current) void loadHistory(activeIdRef.current).catch(() => {});
      }
      connectedBefore = true;
    });
    socket.on("disconnect", () => dispatch({ type: "status", status: "offline" }));
    socket.on("connect_error", (err) => {
      if (err.message === "unauthorized") onUnauthorizedRef.current();
      else dispatch({ type: "status", status: "offline" });
    });
    socket.on("chat:message", (message) => dispatch({ type: "message", message }));
    socket.on("chat:channel-created", (channel) =>
      dispatch({ type: "channel-added", channel }),
    );

    return () => {
      socket.disconnect();
    };
  }, [token, loadChannels, loadHistory]);

  // Canais na abertura.
  useEffect(() => {
    loadChannels().catch(() => {});
  }, [loadChannels]);

  // Histórico do canal aberto, na primeira vez que ele é aberto.
  const activeMessages = state.activeId ? state.messages[state.activeId] : undefined;
  useEffect(() => {
    if (state.activeId && activeMessages === undefined) {
      loadHistory(state.activeId).catch(() => {});
    }
  }, [state.activeId, activeMessages, loadHistory]);

  // Trocou o canal na URL: abre ele (se existir).
  useEffect(() => {
    const target = state.channels.find((c) => c.name === activeName);
    if (target && target.id !== state.activeId) dispatch({ type: "select", id: target.id });
  }, [activeName, state.channels, state.activeId]);

  const loadOlder = useCallback(async () => {
    const id = activeIdRef.current;
    const oldest = id ? state.messages[id]?.[0] : undefined;
    if (id && oldest) await loadHistory(id, oldest.id);
  }, [state.messages, loadHistory]);

  const send = useCallback(
    async (content: string) => {
      const id = activeIdRef.current;
      if (!id) return;
      const message = await chatApi.sendMessage(token, id, content).catch(handleError);
      dispatch({ type: "message", message });
    },
    [token, handleError],
  );

  /** Cria o canal e devolve ele; quem chamou decide se navega até lá. */
  const createChannel = useCallback(
    async (name: string): Promise<Channel> => {
      const channel = await chatApi.createChannel(token, name).catch(handleError);
      dispatch({ type: "channel-added", channel });
      return channel;
    },
    [token, handleError],
  );

  const activeChannel = state.channels.find((c) => c.id === state.activeId) ?? null;

  return {
    channels: state.channels,
    activeChannel,
    messages: activeMessages,
    hasMore: state.activeId ? (state.hasMore[state.activeId] ?? false) : false,
    unread: state.unread,
    status: state.status,
    loadOlder,
    send,
    createChannel,
  };
}
