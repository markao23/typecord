import { useState } from "react";
import type { FormEvent } from "react";
import { FormInput } from "./FromInput";

export interface LoginCredentials {
  email: string;
  password: string;
}

interface FieldErrors {
  email?: string;
  password?: string;
}

interface DiscordLoginCardProps {
  onSubmit: (credentials: LoginCredentials) => void | Promise<void>;
  isLoading?: boolean;
  serverError?: string;
  onForgotPassword?: () => void;
  onRegisterClick?: () => void;
}

export function DiscordLoginCard({
  onSubmit,
  isLoading = false,
  serverError = "",
  onForgotPassword,
  onRegisterClick,
}: DiscordLoginCardProps) {
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const errors: FieldErrors = {};

    if (!email.trim()) errors.email = "Campo obrigatório";
    if (!password) errors.password = "Campo obrigatório";

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    onSubmit({ email, password });
  }

  return (
    <section
      aria-labelledby="login-title"
      className="w-full max-w-[784px] bg-discord-card rounded-md shadow-2xl p-8 flex flex-col md:flex-row gap-8 md:gap-12"
    >
      {/* Coluna Esquerda: Formulário */}
      <div className="flex-1 flex flex-col">
        <header className="text-center mb-5">
          <h1
            id="login-title"
            className="text-2xl font-semibold text-discord-heading"
          >
            Boas-vindas de volta!
          </h1>
          <p className="text-discord-muted text-base mt-1">
            Estamos muito animados em te ver novamente!
          </p>
        </header>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
          <FormInput
            id="discord-email"
            label="E-mail ou número de telefone"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            error={fieldErrors.email || serverError}
            autoComplete="username"
          />

          <div className="flex flex-col">
            <FormInput
              id="discord-password"
              label="Senha"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              error={fieldErrors.password || serverError}
              autoComplete="current-password"
            />
            <button
              type="button"
              onClick={onForgotPassword}
              className="self-start text-sm text-discord-link hover:underline mt-1 cursor-pointer"
            >
              Esqueceu sua senha?
            </button>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full h-11 rounded-[3px] bg-discord-blurple hover:bg-discord-blurple-hover disabled:opacity-60 disabled:cursor-not-allowed text-white font-medium text-base transition-colors cursor-pointer mt-1"
          >
            {isLoading ? "Entrando..." : "Entrar"}
          </button>

          <p className="text-sm text-discord-muted -mt-2">
            Precisando de uma conta?{" "}
            <button
              type="button"
              onClick={onRegisterClick}
              className="text-discord-link hover:underline font-medium cursor-pointer"
            >
              Registre-se
            </button>
          </p>
        </form>
      </div>

      {/* Coluna Direita: QR Code */}
      <aside className="hidden md:flex w-[240px] flex-col items-center justify-center text-center">
        <div className="w-44 h-44 bg-white rounded-md p-2 flex items-center justify-center mb-6 shadow-md">
          <svg
            viewBox="0 0 100 100"
            className="w-full h-full text-discord-input"
            aria-label="QR Code para login rápido"
          >
            <rect x="5" y="5" width="28" height="28" fill="currentColor" rx="3" />
            <rect x="11" y="11" width="16" height="16" fill="white" rx="1" />
            <rect x="15" y="15" width="8" height="8" fill="currentColor" />

            <rect x="67" y="5" width="28" height="28" fill="currentColor" rx="3" />
            <rect x="73" y="11" width="16" height="16" fill="white" rx="1" />
            <rect x="77" y="15" width="8" height="8" fill="currentColor" />

            <rect x="5" y="67" width="28" height="28" fill="currentColor" rx="3" />
            <rect x="11" y="73" width="16" height="16" fill="white" rx="1" />
            <rect x="15" y="77" width="8" height="8" fill="currentColor" />

            <rect x="42" y="10" width="8" height="8" fill="currentColor" />
            <rect x="52" y="20" width="8" height="18" fill="currentColor" />
            <rect x="42" y="42" width="16" height="16" fill="#5865f2" rx="4" />
            <rect x="10" y="45" width="20" height="8" fill="currentColor" />
            <rect x="67" y="45" width="24" height="8" fill="currentColor" />
            <rect x="45" y="67" width="12" height="24" fill="currentColor" />
            <rect x="67" y="67" width="24" height="10" fill="currentColor" />
            <rect x="77" y="82" width="14" height="10" fill="currentColor" />
          </svg>
        </div>

        <h2 className="text-xl font-semibold text-discord-heading mb-2">
          Entrar com código QR
        </h2>
        <p className="text-sm text-discord-muted leading-relaxed">
          Escaneie isto com o{" "}
          <strong className="text-discord-heading font-semibold">
            app móvel do Discord
          </strong>{" "}
          para fazer login imediatamente.
        </p>
      </aside>
    </section>
  );
}