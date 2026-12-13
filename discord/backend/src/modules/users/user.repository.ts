/** Dados públicos do usuário: nunca inclui o hash da senha. */
export interface User {
  id: string;
  username: string;
  email: string;
}

export interface UserRecord extends User {
  passwordHash: string;
}

export interface NewUser {
  username: string;
  email: string;
  passwordHash: string;
}

/** Lançado quando o e-mail ou o nome de usuário já estão em uso. */
export class DuplicateUserError extends Error {
  constructor(readonly field: "email" | "username") {
    super(`${field} já cadastrado`);
  }
}

/** Acesso aos usuários salvos. O MySQL é a implementação real; os testes usam uma em memória. */
export interface UserRepository {
  findById(id: string): Promise<UserRecord | null>;
  findByEmail(email: string): Promise<UserRecord | null>;
  findByUsername(username: string): Promise<UserRecord | null>;
  /** Lança `DuplicateUserError` se o e-mail ou o username já existirem. */
  create(user: NewUser): Promise<User>;
}

export function toPublicUser({ id, username, email }: User): User {
  return { id, username, email };
}
