import { apiRequest } from "./api";

export interface Channel {
  id: string;
  name: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  channelId: string;
  content: string;
  createdAt: string;
  author: { id: string; username: string };
}

export const MESSAGE_MAX_LENGTH = 2000;

export async function listChannels(token: string): Promise<Channel[]> {
  const { channels } = await apiRequest<{ channels: Channel[] }>("/chat/channels", { token });
  return channels;
}

export async function createChannel(token: string, name: string): Promise<Channel> {
  const { channel } = await apiRequest<{ channel: Channel }>("/chat/channels", {
    method: "POST",
    token,
    body: { name },
  });
  return channel;
}

/** Mensagens mais recentes do canal (ou anteriores a `before`), em ordem cronológica. */
export async function listMessages(
  token: string,
  channelId: string,
  before?: string,
): Promise<ChatMessage[]> {
  const query = before ? `?before=${encodeURIComponent(before)}` : "";
  const { messages } = await apiRequest<{ messages: ChatMessage[] }>(
    `/chat/channels/${channelId}/messages${query}`,
    { token },
  );
  return messages;
}

export async function sendMessage(
  token: string,
  channelId: string,
  content: string,
): Promise<ChatMessage> {
  const { message } = await apiRequest<{ message: ChatMessage }>(
    `/chat/channels/${channelId}/messages`,
    { method: "POST", token, body: { content } },
  );
  return message;
}
