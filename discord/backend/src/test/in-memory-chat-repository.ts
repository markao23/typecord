import { randomUUID } from "node:crypto";
import {
  DuplicateChannelError,
  type Channel,
  type ChatMessage,
  type ChatRepository,
  type NewMessage,
} from "../modules/chat/chat.repository.js";

/** Substitui o MySQL nos testes. Começa com o canal #geral, como a migration. */
export class InMemoryChatRepository implements ChatRepository {
  readonly channels: Channel[] = [
    { id: randomUUID(), name: "geral", createdAt: new Date().toISOString() },
  ];
  readonly messages: ChatMessage[] = [];
  private nextMessageId = 1;

  async listChannels() {
    return [...this.channels];
  }

  async findChannel(id: string) {
    return this.channels.find((channel) => channel.id === id) ?? null;
  }

  async createChannel(name: string) {
    if (this.channels.some((channel) => channel.name === name)) {
      throw new DuplicateChannelError();
    }
    const channel = { id: randomUUID(), name, createdAt: new Date().toISOString() };
    this.channels.push(channel);
    return channel;
  }

  async listMessages(channelId: string, { before, limit }: { before?: string; limit: number }) {
    return this.messages
      .filter((m) => m.channelId === channelId && (!before || Number(m.id) < Number(before)))
      .slice(-limit);
  }

  async createMessage({ channelId, author, content }: NewMessage) {
    const message: ChatMessage = {
      id: String(this.nextMessageId++),
      channelId,
      content,
      createdAt: new Date().toISOString(),
      author: { id: author.id, username: author.username },
    };
    this.messages.push(message);
    return message;
  }
}
