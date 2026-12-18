import { useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QrLoginApproval } from "./components/QrLoginApproval";
import { QR_URL_PARAM } from "./services/qrLogin";
import type { QrLoginUser } from "./services/qrLogin";
import { LoginPage } from "./features/auth/LoginPage";
import type { User } from "./features/auth/LoginPage";
import { RootLayout } from "./layouts/RootLayout";
import { ChatLayout } from "./features/chat/ChatLayout";
import { FriendsPage } from "./features/chat/FriendsPage";
import { ChatPage } from "./features/chat/ChatPage";
import { PATHS } from "./routes/paths";
import "./App.css";

const USER_STORAGE_KEY = "@discord-clone:user";

const QR_DEVICE_USER: QrLoginUser = {
  username: "admin",
  email: "admin@discord.com",
};

const qrSessionToApprove = new URLSearchParams(window.location.search).get(
  QR_URL_PARAM,
);

export function App() {
  // 1. Lê o usuário salvo no localStorage ao iniciar o app
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem(USER_STORAGE_KEY);
    return saved ? (JSON.parse(saved) as User) : null;
  });

  function handleLoginSuccess(loggedUser: User) {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(loggedUser));
    setUser(loggedUser);
  }

  if (qrSessionToApprove) {
    return (
      <main className="min-h-screen w-full bg-discord-blurple bg-[radial-gradient(ellipse_at_top_left,_#7983f5_0%,_#5865f2_45%,_#3c45a5_100%)] flex items-center justify-center p-4 font-sans">
        <QrLoginApproval
          sessionId={qrSessionToApprove}
          deviceUser={QR_DEVICE_USER}
        />
      </main>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path={PATHS.LOGIN}
          element={
            user ? (
              <Navigate to={PATHS.ME} replace />
            ) : (
              <LoginPage onLoginSuccess={handleLoginSuccess} />
            )
          }
        />

        <Route
          path="/channels"
          element={user ? <RootLayout /> : <Navigate to={PATHS.LOGIN} replace />}
        >
          {/* 2. Se digitar só "/channels", redireciona automaticamente para "/channels/@me" */}
          <Route index element={<Navigate to="@me" replace />} />

          <Route path="@me" element={<ChatLayout />}>
            <Route index element={<FriendsPage />} />
            <Route path=":channelId" element={<ChatPage />} />
          </Route>

          <Route path=":serverId" element={<ChatLayout />}>
            <Route path=":channelId" element={<ChatPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to={PATHS.ME} replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;