import { randomUUID } from "node:crypto";
import {
  DuplicateUserError,
  toPublicUser,
  type NewUser,
  type User,
  type UserRecord,
  type UserRepository,
} from "../modules/users/user.repository.js";

/** Substitui o MySQL nos testes, com as mesmas regras de unicidade. */
export class InMemoryUserRepository implements UserRepository {
  readonly records = new Map<string, UserRecord>();

  async findById(id: string) {
    return this.records.get(id) ?? null;
  }

  async findByEmail(email: string) {
    return this.find((user) => user.email === email);
  }

  async findByUsername(username: string) {
    return this.find((user) => user.username === username);
  }

  async create(user: NewUser): Promise<User> {
    if (this.find((u) => u.email === user.email)) throw new DuplicateUserError("email");
    if (this.find((u) => u.username === user.username)) {
      throw new DuplicateUserError("username");
    }

    const record = { id: randomUUID(), ...user };
    this.records.set(record.id, record);
    return toPublicUser(record);
  }

  private find(predicate: (user: UserRecord) => boolean): UserRecord | null {
    for (const user of this.records.values()) if (predicate(user)) return user;
    return null;
  }
}
