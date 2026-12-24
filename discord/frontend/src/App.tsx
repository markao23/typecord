import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ChatScreen } from "./components/chat/ChatScreen";
import { QrLoginApproval } from "./components/QrLoginApproval";
import { LoginPage } from "./features/auth/LoginPage";
import { ChatLayout } from "./features/chat/ChatLayout";
import { ChatPage } from "./features/chat/ChatPage";
import { FriendsPage } from "./features/chat/FriendsPage";
import { AuthContext } from "./hooks/useAuth";
import { RootLayout } from "./layouts/RootLayout";
import { DEFAULT_CHANNEL, PATHS, TYPECORD_SERVER_ID } from "./routes/paths";
import { ApiError } from "./services/api";
import { fetchCurrentUser, loadToken, logout, saveToken } from "./services/auth";
import type { Session, User } from "./services/auth";
import { QR_URL_PARAM } from "./services/qrLogin";
import "./App.css";
import { RegisterPage } from "./features/auth/RegisterPage";

type AuthState =
  | { status: "loading" }
  | { status: "anonymous" }
  | { status: "authenticated"; session: Session };

function readQrParam(): string | null {
  return new URLSearchParams(window.location.search).get(QR_URL_PARAM);
}

const BACKGROUND =
  "min-h-screen w-full bg-discord-blurple bg-[radial-gradient(ellipse_at_top_left,_#7983f5_0%,_#5865f2_45%,_#3c45a5_100%)] flex items-center justify-center p-4 font-sans";
const USER_STORAGE_KEY = "@discord-clone:user"

export function App() {
  // Com um token salvo, começa "carregando" até confirmar com o servidor.
  const [auth, setAuth] = useState<AuthState>(() =>
    loadToken() ? { status: "loading" } : { status: "anonymous" },
  );
  const [user, setUser] = useState< User | null>(() => {
    const saved = localStorage.getItem(USER_STORAGE_KEY);
    return saved ? (JSON.parse(saved) as User) : null;
  })
  /** Aberto pelo QR de outro dispositivo: `/?qr=<id>`. */
  const [qrSessionId, setQrSessionId] = useState<string | null>(readQrParam);
  const [restoreError, setRestoreError] = useState("");

  useEffect(() => {
    const token = loadToken();
    if (!token) return;

    let cancelled = false;
    fetchCurrentUser(token)
      .then((user) => {
        if (!cancelled) setAuth({ status: "authenticated", session: { token, user } });
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) saveToken(null);
        else setRestoreError(err instanceof ApiError ? err.message : "Algo deu errado.");
        setAuth({ status: "anonymous" });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function startSession(session: Session) {
    saveToken(session.token);
    setRestoreError("");
    setAuth({ status: "authenticated", session });
  }

  function handleLogout() {
    if (auth.status === "authenticated") void logout(auth.session.token);
    saveToken(null);
    setAuth({ status: "anonymous" });
  }

  function handleLoginSucess(loggedUser: User) {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(loggedUser));
    setUser(loggedUser);
  }

  function leaveQrApproval() {
    const url = new URL(window.location.href);
    url.searchParams.delete(QR_URL_PARAM);
    window.history.replaceState(null, "", url);
    setQrSessionId(null);
  }

  if (auth.status === "loading") {
    return (
      <main className={BACKGROUND}>
        <p className="text-white font-medium">Carregando...</p>
      </main>
    );
  }

  const session = auth.status === "authenticated" ? auth.session : null;

  if (qrSessionId) {
    return session ? (
      <main className={BACKGROUND}>
        <QrLoginApproval sessionId={qrSessionId} deviceSession={session} onDone={leaveQrApproval} />
      </main>
    ) : (
      <LoginPage approvingQr onLoginSuccess={startSession} initialError={restoreError} />
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path={PATHS.LOGIN}
          element={
            session ? (
              <Navigate to={PATHS.CHAT()} replace />
            ) : (
              <LoginPage onLoginSuccess={startSession} initialError={restoreError} />
            )
          }
        />

        <Route 
          path={PATHS.REGISTER}
          element={
            user ? (
              <Navigate to={PATHS.ME} replace /> 
            ) : (
              <RegisterPage onRegisterSuccess={handleLoginSucess} />
            )
          }
        />Não é possível encontrar o nome 'user'.

        <Route
          path={PATHS.CHANNELS}
          element={
            session ? (
              <AuthContext value={{ session, logout: handleLogout }}>
                <RootLayout />
              </AuthContext>
            ) : (
              <Navigate to={PATHS.LOGIN} replace />
            )
          }
        >
          <Route index element={<Navigate to="@me" replace />} />

          <Route path="@me" element={<ChatLayout />}>
            <Route index element={<FriendsPage />} />
            <Route path=":channelId" element={<ChatPage />} />
          </Route>

          {/* Chat real (backend). Os outros servidores ainda são mock. */}
          <Route path={TYPECORD_SERVER_ID}>
            <Route index element={<Navigate to={DEFAULT_CHANNEL} replace />} />
            <Route path=":channelName" element={<ChatScreen />} />
          </Route>

          <Route path=":serverId" element={<ChatLayout />}>
            <Route path=":channelId" element={<ChatPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to={session ? PATHS.CHAT() : PATHS.LOGIN} replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
