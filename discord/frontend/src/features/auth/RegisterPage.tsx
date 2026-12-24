import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PATHS } from "../../routes/paths";
import { type User } from "./LoginPage";

interface RegisterPageProps {
  onRegisterSuccess: (user: User) => void;
}

export function RegisterPage({ onRegisterSuccess }: RegisterPageProps) {
  const navigate = useNavigate()

  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    if (!email.trim() || !username.trim() || password.length < 6) {
      setError("Preencha os campos obrigatórios (senha mínima de 6 caracteres).");
      return;
    }

    setIsLoading(true);
    // Simulação até conectar com o backend (ex: POST /api/register)
    await new Promise((resolve) => setTimeout(resolve, 800));

    onRegisterSuccess({id: crypto.randomUUID(), email: email.trim(), username: username.trim() });
    setIsLoading(false);
    navigate(PATHS.ME, { replace: true });
  }

  return (
    <main className="min-h-screen w-full bg-discord-blurple bg-[radial-gradient(ellipse_at_top_left,_#7983f5_0%,_#5865f2_45%,_#3c45a5_100%)] flex items-center justify-center p-4 font-sans">
      <div className="w-full max-w-[480px] rounded-md bg-discord-card p-8 shadow-2xl">
        <h1 className="mb-5 text-center text-2xl font-semibold text-discord-heading">
          Criar uma conta
        </h1>

        {error && (
          <div className="mb-4 rounded-[3px] border border-discord-danger/50 bg-discord-danger/10 px-3 py-2 text-xs text-discord-danger">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-discord-muted">
              E-mail <span className="text-discord-danger">*</span>
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-10 w-full rounded-[3px] bg-discord-input px-3 text-sm text-discord-heading outline-none focus:ring-2 focus:ring-discord-link"
            />
          </div>

          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-discord-muted">
              Nome de exibição
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="h-10 w-full rounded-[3px] bg-discord-input px-3 text-sm text-discord-heading outline-none focus:ring-2 focus:ring-discord-link"
            />
          </div>

          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-discord-muted">
              Nome de usuário <span className="text-discord-danger">*</span>
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="h-10 w-full rounded-[3px] bg-discord-input px-3 text-sm text-discord-heading outline-none focus:ring-2 focus:ring-discord-link"
            />
          </div>

          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-discord-muted">
              Senha <span className="text-discord-danger">*</span>
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-10 w-full rounded-[3px] bg-discord-input px-3 text-sm text-discord-heading outline-none focus:ring-2 focus:ring-discord-link"
            />
          </div>

          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-discord-muted">
              Data de nascimento <span className="text-discord-danger">*</span>
            </label>
            <input
              type="date"
              required
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="h-10 w-full rounded-[3px] bg-discord-input px-3 text-sm text-discord-heading outline-none focus:ring-2 focus:ring-discord-link [color-scheme:dark]"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="mt-2 h-11 w-full cursor-pointer rounded-[3px] bg-discord-blurple font-medium text-white transition-colors hover:bg-discord-blurple-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? "Criando conta..." : "Continuar"}
          </button>
        </form>

        <p className="mt-4 text-sm text-discord-muted">
          <Link to={PATHS.LOGIN} className="text-discord-link hover:underline">
            Já tem uma conta?
          </Link>
        </p>
      </div>
    </main>
  );
}