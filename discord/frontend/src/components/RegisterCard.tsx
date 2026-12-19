import { useState } from "react";
import type { FormEvent } from "react";
import { FormInput } from "./FromInput";

export interface RegisterData {
  email: string;
  username: string;
  password: string;
}

export type RegisterErrors = Partial<Record<keyof RegisterData, string>>;

interface RegisterCardProps {
  onSubmit: (data: RegisterData) => void | Promise<void>;
  isLoading?: boolean;
  /** Erros por campo vindos do servidor (ex.: e-mail já cadastrado). */
  fieldErrors?: RegisterErrors;
  /** Erro geral (ex.: sem conexão). */
  serverError?: string;
  onLoginClick: () => void;
}

export function RegisterCard({
  onSubmit,
  isLoading = false,
  fieldErrors = {},
  serverError = "",
  onLoginClick,
}: RegisterCardProps) {
  const [data, setData] = useState<RegisterData>({ email: "", username: "", password: "" });
  const [localErrors, setLocalErrors] = useState<RegisterErrors>({});

  const errors = { ...fieldErrors, ...localErrors };

  function update(field: keyof RegisterData, value: string) {
    setData((d) => ({ ...d, [field]: value }));
    setLocalErrors((e) => ({ ...e, [field]: undefined }));
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const next: RegisterErrors = {};
    if (!data.email.trim()) next.email = "Campo obrigatório";
    if (!data.username.trim()) next.username = "Campo obrigatório";
    if (data.password.length < 8) next.password = "Mínimo de 8 caracteres";

    setLocalErrors(next);
    if (Object.values(next).some(Boolean)) return;
    onSubmit(data);
  }

  return (
    <section
      aria-labelledby="register-title"
      className="w-full max-w-[480px] bg-discord-card rounded-md shadow-2xl p-8"
    >
      <header className="text-center mb-5">
        <h1 id="register-title" className="text-2xl font-semibold text-discord-heading">
          Criar uma conta
        </h1>
      </header>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        <FormInput
          id="register-email"
          label="E-mail"
          type="email"
          value={data.email}
          onChange={(e) => update("email", e.target.value)}
          required
          error={errors.email}
          autoComplete="email"
        />
        <FormInput
          id="register-username"
          label="Nome de usuário"
          value={data.username}
          onChange={(e) => update("username", e.target.value)}
          required
          error={errors.username}
          autoComplete="username"
        />
        <FormInput
          id="register-password"
          label="Senha"
          type="password"
          value={data.password}
          onChange={(e) => update("password", e.target.value)}
          required
          error={errors.password}
          autoComplete="new-password"
        />

        <p className="text-xs text-discord-muted -mt-2">
          Nome de usuário: letras, números, _ e . · Senha: pelo menos 8 caracteres.
        </p>

        {serverError && (
          <p role="alert" className="text-sm text-discord-danger">
            {serverError}
          </p>
        )}

        <button
          type="submit"
          disabled={isLoading}
          className="w-full h-11 rounded-[3px] bg-discord-blurple hover:bg-discord-blurple-hover disabled:opacity-60 disabled:cursor-not-allowed text-white font-medium text-base transition-colors cursor-pointer"
        >
          {isLoading ? "Criando conta..." : "Continuar"}
        </button>

        <button
          type="button"
          onClick={onLoginClick}
          className="self-start text-sm text-discord-link hover:underline cursor-pointer"
        >
          Já tem uma conta?
        </button>
      </form>
    </section>
  );
}
