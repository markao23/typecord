import { randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
) => Promise<Buffer>;

const HASH_LENGTH = 64;
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** Usado quando o e-mail não existe, para o tempo de resposta não revelar isso. */
const DUMMY_SALT = randomBytes(16);
const DUMMY_HASH = Buffer.alloc(HASH_LENGTH);

export interface User {
  id: string;
  username: string;
  email: string;
}

interface StoredUser extends User {
  passwordSalt: Buffer;
  passwordHash: Buffer;
}

interface StoredToken {
  userId: string;
  expiresAt: number;
}

/**
 * Usuários e tokens de sessão.
 *
 * Ainda não há banco de dados: tudo fica em memória e se perde ao reiniciar.
 * Quando o banco entrar, só esta classe precisa mudar.
 */
export class AuthService {
  private readonly users = new Map<string, StoredUser>();
  private readonly tokens = new Map<string, StoredToken>();

  async createUser(input: {
    username: string;
    email: string;
    password: string;
  }): Promise<User> {
    const email = input.email.trim().toLowerCase();
    if (this.findByEmail(email)) {
      throw new Error(`E-mail já cadastrado: ${email}`);
    }

    const passwordSalt = randomBytes(16);
    const user: StoredUser = {
      id: randomUUID(),
      username: input.username,
      email,
      passwordSalt,
      passwordHash: await scryptAsync(input.password, passwordSalt, HASH_LENGTH),
    };
    this.users.set(user.id, user);
    return toPublicUser(user);
  }

  /** Retorna o usuário se e-mail e senha conferem; caso contrário, `null`. */
  async verifyCredentials(email: string, password: string): Promise<User | null> {
    const user = this.findByEmail(email.trim().toLowerCase());
    const hash = await scryptAsync(
      password,
      user?.passwordSalt ?? DUMMY_SALT,
      HASH_LENGTH,
    );
    const expected = user?.passwordHash ?? DUMMY_HASH;

    if (!user || !timingSafeEqual(hash, expected)) return null;
    return toPublicUser(user);
  }

  issueToken(userId: string): string {
    const token = randomBytes(32).toString("base64url");
    this.tokens.set(token, { userId, expiresAt: Date.now() + TOKEN_TTL_MS });
    return token;
  }

  /** Usuário dono do token, ou `null` se o token não existe ou expirou. */
  resolveToken(token: string): User | null {
    const stored = this.tokens.get(token);
    if (!stored) return null;

    if (Date.now() >= stored.expiresAt) {
      this.tokens.delete(token);
      return null;
    }

    const user = this.users.get(stored.userId);
    return user ? toPublicUser(user) : null;
  }

  revokeToken(token: string): void {
    this.tokens.delete(token);
  }

  private findByEmail(email: string): StoredUser | undefined {
    for (const user of this.users.values()) {
      if (user.email === email) return user;
    }
    return undefined;
  }
}

function toPublicUser({ id, username, email }: StoredUser): User {
  return { id, username, email };
}
