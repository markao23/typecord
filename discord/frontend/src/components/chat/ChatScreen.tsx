import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { useChat } from "../../hooks/useChat";
import { DEFAULT_CHANNEL, PATHS } from "../../routes/paths";
import { ApiError } from "../../services/api";
import { Avatar } from "./Avatar";
import { MessageComposer } from "./MessageComposer";
import { MessageList } from "./MessageList";

/** Chat real do servidor typecord: rota `/channels/typecord/:channelName`. */
export function ChatScreen() {
  const { session, logout } = useAuth();
  const { channelName = DEFAULT_CHANNEL } = useParams<{ channelName: string }>();
  const navigate = useNavigate();
  const chat = useChat(session.token, logout, channelName);
  const [menuOpen, setMenuOpen] = useState(false);

  // Canal da URL não existe: troca a URL pelo canal que abriu no lugar (#geral).
  const active = chat.activeChannel;
  const urlIsUnknown =
    chat.channels.length > 0 && !chat.channels.some((c) => c.name === channelName);
  useEffect(() => {
    if (urlIsUnknown && active) navigate(PATHS.CHAT(active.name), { replace: true });
  }, [urlIsUnknown, active, navigate]);

  function select(name: string) {
    navigate(PATHS.CHAT(name));
    setMenuOpen(false);
  }

  async function createChannel(name: string) {
    const channel = await chat.createChannel(name);
    select(channel.name);
  }

  return (
    <div className="relative flex flex-1 min-w-0 bg-discord-card text-left text-discord-heading text-base">
      {/* Fundo escuro atrás do menu no celular */}
      {menuOpen && (
        <button
          type="button"
          aria-label="Fechar lista de canais"
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-10 bg-black/50 md:hidden"
        />
      )}

      <aside
        className={`${menuOpen ? "flex" : "hidden"} md:flex fixed md:static inset-y-0 left-0 z-20 w-60 shrink-0 flex-col bg-discord-sidebar`}
      >
        <header className="h-12 px-4 flex items-center shadow-[0_1px_0_rgba(0,0,0,0.25)] font-semibold">
          typecord
        </header>

        <ChannelList
          channels={chat.channels}
          activeId={chat.activeChannel?.id ?? null}
          unread={chat.unread}
          onSelect={select}
          onCreate={createChannel}
        />

        <footer className="h-14 px-2 flex items-center gap-2 bg-[#232428]">
          <Avatar username={session.user.username} size={32} />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold truncate">{session.user.username}</p>
            <p className="text-xs text-discord-muted truncate">{session.user.email}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="px-2 h-8 rounded text-xs text-discord-muted hover:text-discord-heading hover:bg-discord-hover cursor-pointer"
          >
            Sair
          </button>
        </footer>
      </aside>

      <main className="flex-1 min-w-0 flex flex-col">
        <header className="h-12 shrink-0 px-4 flex items-center gap-2 shadow-[0_1px_0_rgba(0,0,0,0.25)]">
          <button
            type="button"
            aria-label="Abrir lista de canais"
            onClick={() => setMenuOpen(true)}
            className="md:hidden -ml-1 mr-1 w-8 h-8 rounded text-discord-muted hover:bg-discord-hover cursor-pointer"
          >
            ☰
          </button>
          <span className="text-2xl text-discord-muted leading-none" aria-hidden="true">
            #
          </span>
          <h1 className="font-semibold tracking-normal truncate">{chat.activeChannel?.name ?? "..."}</h1>
          <ConnectionBadge status={chat.status} />
        </header>

        {chat.status === "offline" && (
          <div role="status" className="px-4 py-1.5 bg-discord-danger text-white text-sm text-center">
            Sem conexão com o servidor. Tentando reconectar...
          </div>
        )}

        {chat.activeChannel ? (
          <>
            <MessageList
              key={chat.activeChannel.id}
              channelName={chat.activeChannel.name}
              messages={chat.messages}
              hasMore={chat.hasMore}
              onLoadOlder={chat.loadOlder}
            />
            <MessageComposer channelName={chat.activeChannel.name} onSend={chat.send} />
          </>
        ) : (
          <p className="flex-1 grid place-items-center text-discord-muted">Carregando canais...</p>
        )}
      </main>
    </div>
  );
}

function ConnectionBadge({ status }: { status: "connecting" | "online" | "offline" }) {
  const label = { connecting: "Conectando", online: "Online", offline: "Offline" }[status];
  const color = {
    connecting: "bg-yellow-400",
    online: "bg-green-500",
    offline: "bg-discord-danger",
  }[status];

  return (
    <span className="ml-auto flex items-center gap-1.5 text-xs text-discord-muted" title={label}>
      <span className={`w-2 h-2 rounded-full ${color}`} aria-hidden="true" />
      <span className="hidden sm:inline">{label}</span>
    </span>
  );
}

interface ChannelListProps {
  channels: { id: string; name: string }[];
  activeId: string | null;
  unread: Record<string, boolean>;
  onSelect: (name: string) => void;
  onCreate: (name: string) => Promise<void>;
}

function ChannelList({ channels, activeId, unread, onSelect, onCreate }: ChannelListProps) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError("");
    try {
      await onCreate(name);
      setName("");
      setCreating(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível criar o canal.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <nav aria-label="Canais" className="flex-1 overflow-y-auto px-2 pt-4">
      <div className="px-2 mb-1 flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-discord-muted">
          Canais de texto
        </h2>
        <button
          type="button"
          aria-label="Criar canal"
          title="Criar canal"
          onClick={() => setCreating((v) => !v)}
          className="w-5 h-5 leading-none text-lg text-discord-muted hover:text-discord-heading cursor-pointer"
        >
          +
        </button>
      </div>

      {creating && (
        <form onSubmit={handleCreate} className="px-2 mb-2">
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="novo-canal"
            maxLength={32}
            aria-label="Nome do novo canal"
            className="w-full h-8 px-2 rounded bg-discord-input text-sm outline-none focus:ring-2 focus:ring-discord-link"
          />
          {error && <p className="mt-1 text-xs text-discord-danger">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="mt-1 w-full h-7 rounded bg-discord-blurple hover:bg-discord-blurple-hover disabled:opacity-60 text-xs font-medium cursor-pointer"
          >
            {busy ? "Criando..." : "Criar canal"}
          </button>
        </form>
      )}

      <ul className="flex flex-col gap-0.5">
        {channels.map((channel) => {
          const active = channel.id === activeId;
          const hasUnread = !active && unread[channel.id];
          return (
            <li key={channel.id} className="relative">
              {hasUnread && (
                <span
                  aria-hidden="true"
                  className="absolute -left-2 top-1/2 -translate-y-1/2 w-1 h-2 rounded-r bg-discord-heading"
                />
              )}
              <button
                type="button"
                onClick={() => onSelect(channel.name)}
                aria-current={active ? "page" : undefined}
                className={`w-full h-8 px-2 rounded flex items-center gap-1.5 text-left cursor-pointer ${
                  active
                    ? "bg-discord-selected text-discord-heading"
                    : hasUnread
                      ? "text-discord-heading font-semibold hover:bg-discord-hover"
                      : "text-discord-muted hover:bg-discord-hover hover:text-discord-heading"
                }`}
              >
                <span className="text-lg leading-none opacity-70" aria-hidden="true">
                  #
                </span>
                <span className="truncate">{channel.name}</span>
                {hasUnread && <span className="sr-only">(mensagens novas)</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
