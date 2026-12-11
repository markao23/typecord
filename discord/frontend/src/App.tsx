import { useState } from "react";
import { DiscordLoginCard } from "./components/DiscordLoginCard";
import type { LoginCredentials } from "./components/DiscordLoginCard";
import { QrLoginApproval } from "./components/QrLoginApproval";
import { QR_URL_PARAM } from "./services/qrLogin";
import type { QrLoginUser } from "./services/qrLogin";
import "./App.css";

interface User {
  email: string;
}

/** Conta "logada" no dispositivo que escaneia o QR (mock até existir backend). */
const QR_DEVICE_USER: QrLoginUser = {
  username: "admin",
  email: "admin@discord.com",
};

const qrSessionToApprove = new URLSearchParams(window.location.search).get(
  QR_URL_PARAM,
);

export default function App() {
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>("");
  const [user, setUser] = useState<User | null>(null);

  async function handleLogin({ email, password }: LoginCredentials) {
    setIsLoading(true);
    setAuthError("");

    await new Promise((resolve) => setTimeout(resolve, 1000));

    if (email === "admin@discord.com" && password === "123456") {
      setUser({ email });
    } else {
      setAuthError("Login ou senha inválidos.");
    }

    setIsLoading(false);
  }

  function handleQrLogin({ email }: QrLoginUser) {
    setAuthError("");
    setUser({ email });
  }

  return (
    <main className="min-h-screen w-full bg-discord-blurple bg-[radial-gradient(ellipse_at_top_left,_#7983f5_0%,_#5865f2_45%,_#3c45a5_100%)] flex items-center justify-center p-4 font-sans">
      {qrSessionToApprove ? (
        <QrLoginApproval
          sessionId={qrSessionToApprove}
          deviceUser={QR_DEVICE_USER}
        />
      ) : user ? (
        <div className="bg-discord-card text-discord-heading p-8 rounded-md shadow-2xl text-center max-w-sm w-full">
          <h2 className="text-xl font-semibold mb-2">Sessão iniciada</h2>
          <p className="text-discord-muted text-sm mb-6">{user.email}</p>
          <button
            onClick={() => setUser(null)}
            className="w-full h-10 rounded-[3px] bg-discord-danger text-white font-medium hover:opacity-90 transition-opacity cursor-pointer"
          >
            Sair
          </button>
        </div>
      ) : (
        <DiscordLoginCard
          onSubmit={handleLogin}
          isLoading={isLoading}
          serverError={authError}
          onForgotPassword={() => alert("Fluxo de recuperação de senha")}
          onRegisterClick={() => alert("Fluxo de cadastro")}
          onQrLogin={handleQrLogin}
        />
      )}
    </main>
  );
}