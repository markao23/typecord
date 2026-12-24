import { useState } from "react";
import { DiscordLoginCard } from "../../components/DiscordLoginCard";
import type { LoginCredentials } from "../../components/DiscordLoginCard";
import { RegisterCard } from "../../components/RegisterCard";
import type { RegisterData, RegisterErrors } from "../../components/RegisterCard";
import { ApiError } from "../../services/api";
import { login, register } from "../../services/auth";
import type { Session } from "../../services/auth";
import { useNavigate } from "react-router-dom";
import { PATHS } from "../../routes/paths";

interface LoginPageProps {
  onLoginSuccess: (session: Session) => void;
  /** Aberto pelo QR de outro dispositivo: entra para aprovar, sem mostrar outro QR. */
  approvingQr?: boolean;
  /** Erro vindo de fora (ex.: servidor fora do ar ao restaurar a sessão). */
  initialError?: string;
}

export interface User {
  email: string;
  username: string;
  id: string;
}

function errorMessage(err: unknown): string {
  return err instanceof ApiError ? err.message : "Algo deu errado. Tente de novo.";
}

export function LoginPage({ onLoginSuccess, approvingQr = false, initialError = "" }: LoginPageProps) {
  const [view, setView] = useState<"login" | "register">("login");
  const [isLoading, setIsLoading] = useState(false);
  const [authError, setAuthError] = useState(initialError);
  const [registerErrors, setRegisterErrors] = useState<RegisterErrors>({});
  const navigate = useNavigate();

  async function handleLogin({ email, password }: LoginCredentials) {
    setIsLoading(true);
    setAuthError("");
    try {
      onLoginSuccess(await login(email, password));
    } catch (err) {
      setAuthError(errorMessage(err));
      setIsLoading(false);
    }
  }

  async function handleRegister(data: RegisterData) {
    setIsLoading(true);
    setAuthError("");
    setRegisterErrors({});
    try {
      onLoginSuccess(await register(data));
    } catch (err) {
      const fields = err instanceof ApiError ? err.fieldErrors : {};
      const perField: RegisterErrors = {
        email: fields.email?.[0],
        username: fields.username?.[0],
        password: fields.password?.[0],
      };
      if (Object.values(perField).some(Boolean)) setRegisterErrors(perField);
      else setAuthError(errorMessage(err));
      setIsLoading(false);
    }
  }

  function switchView(next: "login" | "register") {
    setAuthError("");
    setRegisterErrors({});
    setView(next);

    const target = next === "register" ? PATHS.REGISTER : PATHS.LOGIN;
    navigate(target);
  }

  return (
    <main className="min-h-screen w-full bg-discord-blurple bg-[radial-gradient(ellipse_at_top_left,_#7983f5_0%,_#5865f2_45%,_#3c45a5_100%)] flex flex-col items-center justify-center gap-4 p-4 font-sans">
      {approvingQr && (
        <p className="max-w-md text-center text-white font-medium">
          Entre na sua conta neste dispositivo para aprovar o login pelo código QR.
        </p>
      )}
      {view === "register" ? (
        <RegisterCard
          onSubmit={handleRegister}
          isLoading={isLoading}
          fieldErrors={registerErrors}
          serverError={authError}
          onLoginClick={() => switchView("login")}
        />
      ) : (
        <DiscordLoginCard
          onSubmit={handleLogin}
          isLoading={isLoading}
          serverError={authError}
          onForgotPassword={() => alert("Recuperação de senha ainda não existe.")}
          onRegisterClick={() => navigate(PATHS.REGISTER)}
          onQrLogin={approvingQr ? undefined : onLoginSuccess}
        />
      )}
    </main>
  );
}
