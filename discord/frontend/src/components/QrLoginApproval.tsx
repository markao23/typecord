import { useEffect, useState } from "react";
import type { Session } from "../services/auth";
import {
  approveQrLogin,
  denyQrLogin,
  reportQrScan,
} from "../services/qrLogin";

interface QrLoginApprovalProps {
  sessionId: string;
  /** Sessão de quem já está logado neste dispositivo (o "app móvel"). */
  deviceSession: Session;
  /** Sai desta tela (ex.: volta para o chat). */
  onDone: () => void;
}

type ApprovalStatus =
  | "checking"
  | "invalid"
  | "confirm"
  | "sending"
  | "approved"
  | "denied"
  | "error";

export function QrLoginApproval({ sessionId, deviceSession, onDone }: QrLoginApprovalProps) {
  const [status, setStatus] = useState<ApprovalStatus>("checking");
  const { token, user } = deviceSession;

  useEffect(() => {
    let cancelled = false;
    reportQrScan(sessionId, token)
      .then((ok) => !cancelled && setStatus(ok ? "confirm" : "invalid"))
      .catch(() => !cancelled && setStatus("error"));
    return () => {
      cancelled = true;
    };
  }, [sessionId, token]);

  async function answer(approve: boolean) {
    setStatus("sending");
    try {
      await (approve ? approveQrLogin(sessionId, token) : denyQrLogin(sessionId, token));
      setStatus(approve ? "approved" : "denied");
    } catch {
      setStatus("invalid");
    }
  }

  return (
    <section
      aria-labelledby="qr-approval-title"
      aria-live="polite"
      className="bg-discord-card text-center p-8 rounded-md shadow-2xl max-w-sm w-full"
    >
      {status === "checking" && <Message title="Verificando código..." />}

      {status === "invalid" && (
        <Message
          title="Código QR inválido"
          text="Este código expirou ou já foi usado. Gere um novo código na tela de login e tente de novo."
        />
      )}

      {status === "error" && (
        <Message
          title="Sem conexão com o servidor"
          text="Não foi possível verificar o código. Tente de novo em instantes."
        />
      )}

      {(status === "confirm" || status === "sending") && (
        <>
          <Message
            title="Entrar em um novo dispositivo?"
            text={`Um navegador está tentando entrar como ${user.username}. Só confirme se foi você que escaneou o código.`}
          />
          <div className="flex flex-col gap-2 mt-6">
            <button
              type="button"
              disabled={status === "sending"}
              onClick={() => answer(true)}
              className="w-full h-10 rounded-[3px] bg-discord-blurple hover:bg-discord-blurple-hover disabled:opacity-60 text-white font-medium transition-colors cursor-pointer"
            >
              Sim, fazer login
            </button>
            <button
              type="button"
              disabled={status === "sending"}
              onClick={() => answer(false)}
              className="w-full h-10 rounded-[3px] text-discord-heading font-medium hover:underline disabled:opacity-60 cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        </>
      )}

      {status === "approved" && (
        <Message
          title="Login confirmado!"
          text="O outro dispositivo já está conectado."
        />
      )}

      {status === "denied" && (
        <Message title="Login recusado" text="Ninguém entrou na sua conta." />
      )}

      {status !== "checking" && status !== "confirm" && status !== "sending" && (
        <button
          type="button"
          onClick={onDone}
          className="mt-6 text-sm text-discord-link hover:underline cursor-pointer"
        >
          Ir para o chat
        </button>
      )}
    </section>
  );
}

function Message({ title, text }: { title: string; text?: string }) {
  return (
    <>
      <h1 id="qr-approval-title" className="text-xl font-semibold text-discord-heading mb-2">
        {title}
      </h1>
      {text && <p className="text-sm text-discord-muted leading-relaxed">{text}</p>}
    </>
  );
}
