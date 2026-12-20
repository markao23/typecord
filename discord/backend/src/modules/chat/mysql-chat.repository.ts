import { randomUUID } from "node:crypto";
import type { Pool, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import {
  DuplicateChannelError,
  type Channel,
  type ChatMessage,
  type ChatRepository,
  type NewMessage,
} from "./chat.repository.js";

interface ChannelRow extends RowDataPacket {
  id: string;
  name: string;
  created_at: Date;
}

interface MessageRow extends RowDataPacket {
  id: number;
  channel_id: string;
  content: string;
  created_at: Date;
  author_id: string;
  author_username: string;
}

export class MySqlChatRepository implements ChatRepository {
  constructor(private readonly db: Pool) {}

  async listChannels(): Promise<Channel[]> {
    const [rows] = await this.db.query<ChannelRow[]>(
      "SELECT id, name, created_at FROM channels ORDER BY created_at, name",
    );
    return rows.map(toChannel);
  }

  async findChannel(id: string): Promise<Channel | null> {
    const [rows] = await this.db.query<ChannelRow[]>(
      "SELECT id, name, created_at FROM channels WHERE id = ? LIMIT 1",
      [id],
    );
    return rows[0] ? toChannel(rows[0]) : null;
  }

  async createChannel(name: string): Promise<Channel> {
    const channel = { id: randomUUID(), name, createdAt: new Date() };
    try {
      await this.db.query("INSERT INTO channels (id, name, created_at) VALUES (?, ?, ?)", [
        channel.id,
        channel.name,
        channel.createdAt,
      ]);
    } catch (err) {
      if ((err as { code?: string }).code === "ER_DUP_ENTRY") throw new DuplicateChannelError();
      throw err;
    }
    return { ...channel, createdAt: channel.createdAt.toISOString() };
  }

  async listMessages(
    channelId: string,
    { before, limit }: { before?: string; limit: number },
  ): Promise<ChatMessage[]> {
    // query (e não execute): o MySQL 8 recusa LIMIT como parâmetro de prepared statement.
    const [rows] = await this.db.query<MessageRow[]>(
      `SELECT m.id, m.channel_id, m.content, m.created_at,
              u.id AS author_id, u.username AS author_username
         FROM messages m
         JOIN users u ON u.id = m.author_id
        WHERE m.channel_id = ? ${before ? "AND m.id < ?" : ""}
        ORDER BY m.id DESC
        LIMIT ?`,
      before ? [channelId, before, limit] : [channelId, limit],
    );
    return rows.map(toMessage).reverse();
  }

  async createMessage({ channelId, author, content }: NewMessage): Promise<ChatMessage> {
    const createdAt = new Date();
    const [result] = await this.db.query<ResultSetHeader>(
      "INSERT INTO messages (channel_id, author_id, content, created_at) VALUES (?, ?, ?, ?)",
      [channelId, author.id, content, createdAt],
    );
    return {
      id: String(result.insertId),
      channelId,
      content,
      createdAt: createdAt.toISOString(),
      author: { id: author.id, username: author.username },
    };
  }
}

function toChannel(row: ChannelRow): Channel {
  return { id: row.id, name: row.name, createdAt: row.created_at.toISOString() };
}

function toMessage(row: MessageRow): ChatMessage {
  return {
    id: String(row.id),
    channelId: row.channel_id,
    content: row.content,
    createdAt: row.created_at.toISOString(),
    author: { id: row.author_id, username: row.author_username },
  };
}
