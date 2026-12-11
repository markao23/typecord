import { QRCodeSVG } from "qrcode.react";
import { useQrLogin } from "../hooks/useQrLogin";
import type { QrLoginState } from "../hooks/useQrLogin";
import type { QrLoginUser } from "../services/qrLogin";

interface QrLoginPanelProps {
  onApproved: (user: QrLoginUser) => void;
}

const INACTIVE_MESSAGES: Record<
  Extract<QrLoginState, { status: "inactive" }>["reason"],
  string
> = {
  expired: "Este código QR expirou.",
  denied: "O login foi recusado no dispositivo.",
  error: "Não foi possível gerar o código QR.",
};

export function QrLoginPanel({ onApproved }: QrLoginPanelProps) {
  const { state, refresh } = useQrLogin(onApproved);

  if (state.status === "scanned") {
    return (
      <div className="flex flex-col items-center text-center" aria-live="polite">
        <div className="w-24 h-24 rounded-full bg-discord-blurple flex items-center justify-center text-4xl font-semibold text-white mb-6 shadow-md">
          {state.user.username.charAt(0).toUpperCase()}
        </div>
        <h2 className="text-xl font-semibold text-discord-heading mb-2">
          Confira seu celular!
        </h2>
        <p className="text-sm text-discord-muted leading-relaxed mb-1">
          Entrando como{" "}
          <strong className="text-discord-heading font-semibold">
            {state.user.username}
          </strong>
          . Confirme o login no app para continuar.
        </p>
        <button
          type="button"
          onClick={refresh}
          className="text-sm text-discord-link hover:underline mt-3 cursor-pointer"
        >
          Não é você? Recomeçar
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center text-center">
      <div className="relative w-44 h-44 bg-white rounded-md p-2 flex items-center justify-center mb-6 shadow-md">
        {state.status === "pending" ? (
          <>
            <QRCodeSVG
              value={state.session.url}
              size={160}
              level="H"
              fgColor="#1e1f22"
              className="w-full h-full"
              title="QR Code para login rápido"
            />
            {/* Marca no centro: o nível H de correção de erro tolera a sobreposição. */}
            <span
              aria-hidden="true"
              className="absolute w-9 h-9 rounded-lg bg-discord-blurple border-4 border-white"
            />
          </>
        ) : (
          <QrPlaceholder />
        )}

        {state.status === "inactive" && (
          <div className="absolute inset-0 rounded-md bg-white/90 flex flex-col items-center justify-center gap-3 p-3">
            <p className="text-xs font-medium text-discord-input">
              {INACTIVE_MESSAGES[state.reason]}
            </p>
            <button
              type="button"
              onClick={refresh}
              className="px-3 h-8 rounded-[3px] bg-discord-blurple hover:bg-discord-blurple-hover text-white text-sm font-medium transition-colors cursor-pointer"
            >
              Gerar novo código
            </button>
          </div>
        )}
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

      {import.meta.env.DEV && state.status === "pending" && (
        <a
          href={state.session.url}
          target="_blank"
          rel="noopener"
          className="text-xs text-discord-link hover:underline mt-3"
        >
          [dev] Simular leitura em nova aba
        </a>
      )}
    </div>
  );
}

function QrPlaceholder() {
  return (
    <div
      role="status"
      aria-label="Gerando código QR"
      className="w-full h-full rounded-sm bg-discord-muted/30 animate-pulse"
    />
  );
}
