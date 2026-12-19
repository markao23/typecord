import { apiRequest } from "./api";

export interface User {
  id: string;
  username: string;
  email: string;
}

export interface Session {
  token: string;
  user: User;
}

const TOKEN_KEY = "typecord:token";

export function login(email: string, password: string): Promise<Session> {
  return apiRequest<Session>("/auth/login", { method: "POST", body: { email, password } });
}

export function register(input: {
  username: string;
  email: string;
  password: string;
}): Promise<Session> {
  return apiRequest<Session>("/auth/register", { method: "POST", body: input });
}

export async function fetchCurrentUser(token: string): Promise<User> {
  const { user } = await apiRequest<{ user: User }>("/auth/me", { token });
  return user;
}

export async function logout(token: string): Promise<void> {
  await apiRequest<void>("/auth/logout", { method: "POST", token }).catch(() => {});
}

/* Token salvo no navegador, para continuar logado ao recarregar a página. */

export function loadToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function saveToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Sem localStorage (ex.: janela anônima restrita): só não lembra o login.
  }
}
