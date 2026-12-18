import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { DiscordLoginCard } from "../../components/DiscordLoginCard";
import type { LoginCredentials } from "../../components/DiscordLoginCard";
import type { QrLoginUser } from "../../services/qrLogin";
import { PATHS } from "../../routes/paths";

export interface User {
  email: string;
}

interface LoginPageProps {
  onLoginSuccess: (user: User) => void;
}

export function LoginPage({ onLoginSuccess }: LoginPageProps) {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>("");

  async function handleLogin({ email, password }: LoginCredentials) {
    setIsLoading(true);
    setAuthError("");

    await new Promise((resolve) => setTimeout(resolve, 1000));

    if (email === "admin@discord.com" && password === "123456") {
      onLoginSuccess({ email });
      navigate(PATHS.ME, { replace: true });
    } else {
      setAuthError("Login ou senha inválidos.");
    }

    setIsLoading(false);
  }

  function handleQrLogin({ email }: QrLoginUser) {
    setAuthError("");
    onLoginSuccess({ email });
    navigate(PATHS.ME, { replace: true });
  }

  return (
    <main className="min-h-screen w-full bg-discord-blurple bg-[radial-gradient(ellipse_at_top_left,_#7983f5_0%,_#5865f2_45%,_#3c45a5_100%)] flex items-center justify-center p-4 font-sans">
      <DiscordLoginCard
        onSubmit={handleLogin}
        isLoading={isLoading}
        serverError={authError}
        onForgotPassword={() => alert("Fluxo de recuperação de senha")}
        onRegisterClick={() => alert("Fluxo de cadastro")}
        onQrLogin={handleQrLogin}
      />
    </main>
  );
}