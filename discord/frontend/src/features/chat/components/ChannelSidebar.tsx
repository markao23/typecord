import { NavLink, useParams } from "react-router-dom";
import { Avatar } from "../../../components/chat/Avatar";
import { useAuth } from "../../../hooks/useAuth";
import { PATHS } from "../../../routes/paths";
import { MOCK_DMS, MOCK_SERVERS, MOCK_SERVER_CHANNELS } from "../mockData";

export function ChannelSidebar() {
  const { serverId } = useParams<{ serverId: string }>();
  const { session, logout } = useAuth();
  const isDMMode = !serverId;

  const currentServer = MOCK_SERVERS.find((s) => s.id === serverId);
  const channels = isDMMode ? MOCK_DMS : (MOCK_SERVER_CHANNELS[serverId] ?? []);
  return (
    <aside className="flex w-60 shrink-0 flex-col bg-discord-sidebar">
      <header className="flex h-12 items-center border-b border-discord-input px-4 font-semibold shadow-xs">
        {isDMMode ? (
          <span className="text-sm text-discord-muted">
            Encontre ou começe uma conversa
          </span>
        ) : (
          <span className="truncate text-discord-heading">
            {currentServer?.name ?? "Servidor"}
          </span>
        )}
      </header>
      <nav>
        {isDMMode && (
          <NavLink
            to={PATHS.ME}
            end
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-md px-2 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-discord-hover text-discord-heading"
                  : "text-discord-muted hover:bg-discord-hover hover:text-discord-heading"
              }`
            }
          >
            <span>Amigos</span>
          </NavLink>
        )}

        <p className="px-2 pt-3 pb-1 text-sm font-semibold uppercase tracking-wide text-discord-muted">
          {isDMMode ? "Mensagem Diretas" : "Canais de texto"}
        </p>

        {channels.map((channel) => {
          const targetUrl = isDMMode
            ? PATHS.DM(channel.id)
            : PATHS.SERVER_CHANNEL(serverId!, channel.id);
          return (
            <NavLink
              key={channel.id}
              to={targetUrl}
              className={({ isActive }) =>
                `flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-discord-hover text-discord-heading"
                    : "text-discord-muted hover:bg-discord-hover hover:text-discord-heading"
                }`
              }
            >
              <span className="text-lg text-discord-heading">
                {channel.type === "dm" ? "@" : "#"}
              </span>
              <span className="truncate">{channel.name}</span>
            </NavLink>
          );
        })}
      </nav>
      <footer className="flex h-[52px] items-center justify-between bg-discord-input/60 px-3">
        <div className="flex items-center gap-2">
          <Avatar username={session.user.username} size={32} />
          <div className="leading-tight">
            <p className="text-sm font-semibold text-discord-heading">
              {session.user.username}
            </p>
            <p className="text-xs text-discord-muted">Online</p>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="text-xs text-discord-danger hover:underline cursor-pointer"
        >
          Sair
        </button>
      </footer>
    </aside>
  );
}
