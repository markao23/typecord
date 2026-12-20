import type { User } from "../users/user.repository.js";
import {
  DuplicateChannelError,
  type Channel,
  type ChatMessage,
  type ChatRepository,
} from "./chat.repository.js";

export type ChatEvent =
  | { type: "message"; message: ChatMessage }
  | { type: "channel-created"; channel: Channel };

interface ChatServiceDeps {
  repository: ChatRepository;
  /** Entrega o evento para todos os usuários conectados (Socket.IO). */
  emit: (event: ChatEvent) => void;
}

/** Canais de texto e mensagens: grava no banco e avisa quem está conectado. */
export class ChatService {
  constructor(private readonly deps: ChatServiceDeps) {}

  listChannels(): Promise<Channel[]> {
    return this.deps.repository.listChannels();
  }

  async createChannel(
    name: string,
  ): Promise<{ ok: true; channel: Channel } | { ok: false; error: "name_taken" }> {
    try {
      const channel = await this.deps.repository.createChannel(name);
      this.deps.emit({ type: "channel-created", channel });
      return { ok: true, channel };
    } catch (err) {
      if (err instanceof DuplicateChannelError) return { ok: false, error: "name_taken" };
      throw err;
    }
  }

  /** `null` se o canal não existe. */
  async history(
    channelId: string,
    options: { before?: string; limit: number },
  ): Promise<ChatMessage[] | null> {
    if (!(await this.deps.repository.findChannel(channelId))) return null;
    return this.deps.repository.listMessages(channelId, options);
  }

  /** `null` se o canal não existe. */
  async sendMessage(
    author: User,
    channelId: string,
    content: string,
  ): Promise<ChatMessage | null> {
    if (!(await this.deps.repository.findChannel(channelId))) return null;

    const message = await this.deps.repository.createMessage({ channelId, author, content });
    this.deps.emit({ type: "message", message });
    return message;
  }
}
