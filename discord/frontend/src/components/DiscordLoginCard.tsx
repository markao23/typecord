import { useState } from "react";
import type { FormEvent } from "react";
import { FormInput } from "./FromInput";
import { QrLoginPanel } from "./QrLoginPanel";
import type { Session } from "../services/auth";
import { Link } from "react-router-dom";
import { PATHS } from "../routes/paths";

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
  /** Quando informado, exibe o login por QR Code e é chamado ao confirmar. */
  onQrLogin?: (session: Session) => void;
}

export function DiscordLoginCard({
  onSubmit,
  isLoading = false,
  serverError = "",
  onForgotPassword,
  onRegisterClick,
  onQrLogin,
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
            <Link
              to={PATHS.REGISTER}
              className="text-discord-link hover:underline font-medium cursor-pointer"
            >
              Registre-se
            </Link>
          </p>
        </form>
      </div>

      {/* Coluna Direita: QR Code */}
      {onQrLogin && (
        <aside className="hidden md:flex w-[240px] flex-col items-center justify-center">
          <QrLoginPanel onApproved={onQrLogin} />
        </aside>
      )}
    </section>
  );
}