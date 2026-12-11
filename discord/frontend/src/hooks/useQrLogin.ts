import { useCallback, useEffect, useRef, useState } from "react";
import {
  createQrSession,
  subscribeToQrSession,
} from "../services/qrLogin";
import type { QrLoginSession, QrLoginUser } from "../services/qrLogin";

export type QrLoginState =
  | { status: "loading" }
  | { status: "pending"; session: QrLoginSession }
  | { status: "scanned"; session: QrLoginSession; user: QrLoginUser }
  | { status: "approved" }
  | { status: "inactive"; reason: "expired" | "denied" | "error" };

/**
 * Cria uma sessão de login por QR e acompanha seus eventos.
 * `refresh()` descarta a sessão atual e gera um novo código.
 */
export function useQrLogin(onApproved: (user: QrLoginUser) => void) {
  const [state, setState] = useState<QrLoginState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  const onApprovedRef = useRef(onApproved);
  useEffect(() => {
    onApprovedRef.current = onApproved;
  });

  useEffect(() => {
    let cancelled = false;
    let expiryTimer: number | undefined;
    let unsubscribe = () => {};

    createQrSession()
      .then((session) => {
        if (cancelled) return;
        setState({ status: "pending", session });

        expiryTimer = window.setTimeout(() => {
          unsubscribe();
          setState({ status: "inactive", reason: "expired" });
        }, session.expiresAt - Date.now());

        unsubscribe = subscribeToQrSession(session, (event) => {
          switch (event.type) {
            case "scanned":
              // Depois de escaneado, o QR não expira mais: aguardamos a confirmação.
              window.clearTimeout(expiryTimer);
              setState({ status: "scanned", session, user: event.user });
              break;
            case "approved":
              unsubscribe();
              setState({ status: "approved" });
              onApprovedRef.current(event.user);
              break;
            case "denied":
              unsubscribe();
              setState({ status: "inactive", reason: "denied" });
              break;
          }
        });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "inactive", reason: "error" });
      });

    return () => {
      cancelled = true;
      window.clearTimeout(expiryTimer);
      unsubscribe();
    };
  }, [attempt]);

  const refresh = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  return { state, refresh };
}
