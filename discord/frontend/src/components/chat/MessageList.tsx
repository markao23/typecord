import { useLayoutEffect, useRef, useState } from "react";
import type { ChatMessage } from "../../services/chat";
import { Avatar } from "./Avatar";

interface MessageListProps {
  channelName: string;
  /** undefined enquanto o histórico carrega. */
  messages: ChatMessage[] | undefined;
  hasMore: boolean;
  onLoadOlder: () => Promise<void>;
}

/** Mensagens seguidas do mesmo autor, dentro deste intervalo, aparecem agrupadas. */
const GROUP_WINDOW_MS = 5 * 60 * 1000;

const timeFormat = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });
const dateFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
const dayFormat = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric" });

const dayKey = (date: Date) => date.toDateString();

function formatTimestamp(date: Date): string {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  if (dayKey(date) === dayKey(today)) return `Hoje às ${timeFormat.format(date)}`;
  if (dayKey(date) === dayKey(yesterday)) return `Ontem às ${timeFormat.format(date)}`;
  return `${dateFormat.format(date)} ${timeFormat.format(date)}`;
}

export function MessageList({ channelName, messages, hasMore, onLoadOlder }: MessageListProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  /** O usuário está no fim da lista? Então mensagens novas rolam a tela. */
  const stickToBottomRef = useRef(true);
  /** Posição a restaurar depois de carregar mensagens antigas no topo. */
  const restoreRef = useRef<{ height: number; top: number } | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (restoreRef.current) {
      el.scrollTop = el.scrollHeight - restoreRef.current.height + restoreRef.current.top;
      restoreRef.current = null;
    } else if (stickToBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  function handleScroll() {
    const el = containerRef.current;
    if (el) stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }

  async function loadOlder() {
    const el = containerRef.current;
    if (el) restoreRef.current = { height: el.scrollHeight, top: el.scrollTop };
    setLoadingOlder(true);
    try {
      await onLoadOlder();
    } finally {
      setLoadingOlder(false);
      requestAnimationFrame(() => (restoreRef.current = null));
    }
  }

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="flex-1 overflow-y-auto pb-4"
      role="log"
      aria-live="polite"
      aria-label={`Mensagens de #${channelName}`}
    >
      {messages === undefined ? (
        <p className="p-4 text-discord-muted">Carregando mensagens...</p>
      ) : (
        <>
          {hasMore ? (
            <div className="flex justify-center py-4">
              <button
                type="button"
                onClick={loadOlder}
                disabled={loadingOlder}
                className="px-3 h-8 rounded bg-discord-hover hover:bg-discord-selected text-sm text-discord-muted disabled:opacity-60 cursor-pointer"
              >
                {loadingOlder ? "Carregando..." : "Carregar mensagens anteriores"}
              </button>
            </div>
          ) : (
            <div className="px-4 pt-10 pb-4">
              <div className="w-16 h-16 rounded-full bg-discord-hover grid place-items-center text-4xl text-discord-heading mb-2">
                #
              </div>
              <h2 className="text-2xl font-bold text-discord-heading">
                Boas-vindas a #{channelName}!
              </h2>
              <p className="text-discord-muted">Este é o começo do canal #{channelName}.</p>
            </div>
          )}

          <ol>
            {messages.map((message, i) => {
              const date = new Date(message.createdAt);
              const prev = messages[i - 1];
              const prevDate = prev ? new Date(prev.createdAt) : null;
              const newDay = !prevDate || dayKey(prevDate) !== dayKey(date);
              const grouped =
                !newDay &&
                prev?.author.id === message.author.id &&
                date.getTime() - prevDate!.getTime() < GROUP_WINDOW_MS;

              return (
                <li key={message.id}>
                  {newDay && (
                    <div className="mx-4 my-2 flex items-center gap-2 text-xs font-semibold text-discord-muted">
                      <span className="flex-1 h-px bg-discord-hover" />
                      {dayFormat.format(date)}
                      <span className="flex-1 h-px bg-discord-hover" />
                    </div>
                  )}
                  <article
                    className={`group flex gap-4 px-4 hover:bg-black/5 ${grouped ? "py-0.5" : "mt-3 pt-0.5 pb-0.5"}`}
                  >
                    {grouped ? (
                      <time
                        dateTime={message.createdAt}
                        className="w-10 shrink-0 pt-1 text-[11px] text-right text-discord-muted opacity-0 group-hover:opacity-100"
                      >
                        {timeFormat.format(date)}
                      </time>
                    ) : (
                      <span className="mt-0.5">
                        <Avatar username={message.author.username} />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      {!grouped && (
                        <p className="flex items-baseline gap-2">
                          <span className="font-semibold text-discord-heading">
                            {message.author.username}
                          </span>
                          <time dateTime={message.createdAt} className="text-xs text-discord-muted">
                            {formatTimestamp(date)}
                          </time>
                        </p>
                      )}
                      <p className="text-[#dbdee1] whitespace-pre-wrap break-words">
                        {message.content}
                      </p>
                    </div>
                  </article>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </div>
  );
}
