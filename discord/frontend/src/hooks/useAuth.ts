import { createContext, useContext } from "react";
import type { Session } from "../services/auth";

export interface AuthContextValue {
  session: Session;
  logout: () => void;
}

/** Sessão do usuário logado. Só existe dentro das rotas protegidas (`/channels`). */
export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth precisa estar dentro de <AuthContext>.");
  return value;
}
