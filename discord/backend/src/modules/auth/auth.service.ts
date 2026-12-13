import { randomBytes } from "node:crypto";
import {
  DuplicateUserError,
  toPublicUser,
  type User,
  type UserRepository,
} from "../users/user.repository.js";
import { hashPassword, verifyPassword } from "./password.js";

export type { User } from "../users/user.repository.js";

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface StoredToken {
  userId: string;
  expiresAt: number;
}

export type RegisterResult =
  | { ok: true; user: User }
  | { ok: false; error: "email_taken" | "username_taken" };

/**
 * Cadastro, login e tokens de sessão.
 *
 * Os usuários ficam no banco (com a senha em hash). Os tokens ainda ficam em
 * memória: reiniciar o servidor desloga todo mundo.
 */
export class AuthService {
  private readonly tokens = new Map<string, StoredToken>();
  /** Hash de uma senha aleatória, comparado quando o e-mail não existe. */
  private dummyHash?: Promise<string>;

  constructor(private readonly users: UserRepository) {}

  async register(input: {
    username: string;
    email: string;
    password: string;
  }): Promise<RegisterResult> {
    const email = normalizeEmail(input.email);
    const username = input.username.trim().toLowerCase();

    if (await this.users.findByEmail(email)) return { ok: false, error: "email_taken" };
    if (await this.users.findByUsername(username)) {
      return { ok: false, error: "username_taken" };
    }

    try {
      const user = await this.users.create({
        username,
        email,
        passwordHash: await hashPassword(input.password),
      });
      return { ok: true, user };
    } catch (err) {
      if (err instanceof DuplicateUserError) {
        return { ok: false, error: `${err.field}_taken` };
      }
      throw err;
    }
  }

  /** Retorna o usuário se e-mail e senha conferem; caso contrário, `null`. */
  async verifyCredentials(email: string, password: string): Promise<User | null> {
    const user = await this.users.findByEmail(normalizeEmail(email));

    // Sem o usuário, compara com um hash qualquer mesmo assim: o tempo de
    // resposta não deve revelar se o e-mail está cadastrado.
    this.dummyHash ??= hashPassword(randomBytes(16).toString("hex"));
    const matches = await verifyPassword(password, user?.passwordHash ?? (await this.dummyHash));

    return user && matches ? toPublicUser(user) : null;
  }

  issueToken(userId: string): string {
    const token = randomBytes(32).toString("base64url");
    this.tokens.set(token, { userId, expiresAt: Date.now() + TOKEN_TTL_MS });
    return token;
  }

  /** Usuário dono do token, ou `null` se o token não existe ou expirou. */
  async resolveToken(token: string): Promise<User | null> {
    const stored = this.tokens.get(token);
    if (!stored) return null;

    if (Date.now() >= stored.expiresAt) {
      this.tokens.delete(token);
      return null;
    }

    const user = await this.users.findById(stored.userId);
    return user ? toPublicUser(user) : null;
  }

  revokeToken(token: string): void {
    this.tokens.delete(token);
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
