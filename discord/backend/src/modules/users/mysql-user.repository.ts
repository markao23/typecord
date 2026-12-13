import { randomUUID } from "node:crypto";
import type { Pool, RowDataPacket } from "mysql2/promise";
import {
  DuplicateUserError,
  toPublicUser,
  type NewUser,
  type User,
  type UserRecord,
  type UserRepository,
} from "./user.repository.js";

interface UserRow extends RowDataPacket {
  id: string;
  username: string;
  email: string;
  password_hash: string;
}

const SELECT_USER = "SELECT id, username, email, password_hash FROM users";

export class MySqlUserRepository implements UserRepository {
  constructor(private readonly db: Pool) {}

  findById(id: string) {
    return this.findOne(`${SELECT_USER} WHERE id = ?`, id);
  }

  findByEmail(email: string) {
    return this.findOne(`${SELECT_USER} WHERE email = ?`, email);
  }

  findByUsername(username: string) {
    return this.findOne(`${SELECT_USER} WHERE username = ?`, username);
  }

  async create(user: NewUser): Promise<User> {
    const id = randomUUID();
    try {
      await this.db.execute(
        "INSERT INTO users (id, username, email, password_hash) VALUES (?, ?, ?, ?)",
        [id, user.username, user.email, user.passwordHash],
      );
    } catch (err) {
      // Dois cadastros simultâneos podem passar pela verificação prévia: o índice UNIQUE decide.
      if (isDuplicateEntry(err)) {
        throw new DuplicateUserError(
          String(err.message).includes("uq_users_username") ? "username" : "email",
        );
      }
      throw err;
    }
    return toPublicUser({ id, ...user });
  }

  private async findOne(sql: string, value: string): Promise<UserRecord | null> {
    const [rows] = await this.db.execute<UserRow[]>(`${sql} LIMIT 1`, [value]);
    const row = rows[0];
    if (!row) return null;

    return {
      id: row.id,
      username: row.username,
      email: row.email,
      passwordHash: row.password_hash,
    };
  }
}

function isDuplicateEntry(err: unknown): err is { code: string; message: string } {
  return (
    typeof err === "object" &&
    err !== null &&
    (err as { code?: unknown }).code === "ER_DUP_ENTRY"
  );
}
