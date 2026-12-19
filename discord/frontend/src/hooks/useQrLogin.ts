import { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "../services/auth";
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
 * A expiração vem do servidor (evento `expired`), não do relógio do navegador.
 */
export function useQrLogin(onApproved: (session: Session) => void) {
  const [state, setState] = useState<QrLoginState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  const onApprovedRef = useRef(onApproved);
  useEffect(() => {
    onApprovedRef.current = onApproved;
  });

  useEffect(() => {
    let cancelled = false;
    let unsubscribe = () => {};

    createQrSession()
      .then((session) => {
        if (cancelled) return;
        setState({ status: "pending", session });

        unsubscribe = subscribeToQrSession(session, (event) => {
          switch (event.type) {
            case "scanned":
              setState({ status: "scanned", session, user: event.user });
              break;
            case "approved":
              unsubscribe();
              setState({ status: "approved" });
              onApprovedRef.current(event.session);
              break;
            case "denied":
              unsubscribe();
              setState({ status: "inactive", reason: "denied" });
              break;
            case "expired":
              unsubscribe();
              setState({ status: "inactive", reason: "expired" });
              break;
          }
        });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "inactive", reason: "error" });
      });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [attempt]);

  const refresh = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  return { state, refresh };
}
