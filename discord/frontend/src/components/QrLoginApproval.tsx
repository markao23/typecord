import { useEffect, useState } from "react";
import {
  approveQrLogin,
  denyQrLogin,
  reportQrScan,
} from "../services/qrLogin";
import type { QrLoginUser } from "../services/qrLogin";

interface QrLoginApprovalProps {
  sessionId: string;
  /** Usuário já autenticado neste dispositivo (o "app móvel"). */
  deviceUser: QrLoginUser;
}

type ApprovalStatus = "checking" | "invalid" | "confirm" | "approved" | "denied";

export function QrLoginApproval({ sessionId, deviceUser }: QrLoginApprovalProps) {
  const [status, setStatus] = useState<ApprovalStatus>("checking");

  useEffect(() => {
    let cancelled = false;
    reportQrScan(sessionId, deviceUser).then((ok) => {
      if (!cancelled) setStatus(ok ? "confirm" : "invalid");
    });
    return () => {
      cancelled = true;
    };
  }, [sessionId, deviceUser]);

  function handleApprove() {
    approveQrLogin(sessionId, deviceUser);
    setStatus("approved");
  }

  function handleDeny() {
    denyQrLogin(sessionId);
    setStatus("denied");
  }

  return (
    <section
      aria-labelledby="qr-approval-title"
      aria-live="polite"
      className="bg-discord-card text-center p-8 rounded-md shadow-2xl max-w-sm w-full"
    >
      {status === "checking" && (
        <Message title="Verificando código..." />
      )}

      {status === "invalid" && (
        <Message
          title="Código QR inválido"
          text="Este código expirou ou a tela de login foi fechada. Gere um novo código e tente de novo."
        />
      )}

      {status === "confirm" && (
        <>
          <Message
            title="Entrar em um novo dispositivo?"
            text={`Um navegador está tentando entrar como ${deviceUser.username}. Só confirme se foi você que escaneou o código.`}
          />
          <div className="flex flex-col gap-2 mt-6">
            <button
              type="button"
              onClick={handleApprove}
              className="w-full h-10 rounded-[3px] bg-discord-blurple hover:bg-discord-blurple-hover text-white font-medium transition-colors cursor-pointer"
            >
              Sim, fazer login
            </button>
            <button
              type="button"
              onClick={handleDeny}
              className="w-full h-10 rounded-[3px] text-discord-heading font-medium hover:underline cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        </>
      )}

      {status === "approved" && (
        <Message
          title="Login confirmado!"
          text="O outro dispositivo já está conectado. Você pode fechar esta aba."
        />
      )}

      {status === "denied" && (
        <Message
          title="Login recusado"
          text="Ninguém entrou na sua conta. Você pode fechar esta aba."
        />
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
