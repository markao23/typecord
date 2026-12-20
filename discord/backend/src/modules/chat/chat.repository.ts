export interface Channel {
  id: string;
  name: string;
  createdAt: string;
}

export interface ChatMessage {
  /** Sequencial: maior = mais recente. */
  id: string;
  channelId: string;
  content: string;
  createdAt: string;
  author: { id: string; username: string };
}

export interface NewMessage {
  channelId: string;
  author: { id: string; username: string };
  content: string;
}

/** Lançado quando já existe um canal com o mesmo nome. */
export class DuplicateChannelError extends Error {
  constructor() {
    super("Canal já existe");
  }
}

/** Canais e mensagens. O MySQL é a implementação real; os testes usam uma em memória. */
export interface ChatRepository {
  listChannels(): Promise<Channel[]>;
  findChannel(id: string): Promise<Channel | null>;
  /** Lança `DuplicateChannelError` se o nome já existir. */
  createChannel(name: string): Promise<Channel>;
  /**
   * As `limit` mensagens mais recentes do canal (ou as anteriores a `before`),
   * em ordem cronológica.
   */
  listMessages(
    channelId: string,
    options: { before?: string; limit: number },
  ): Promise<ChatMessage[]>;
  createMessage(message: NewMessage): Promise<ChatMessage>;
}
