import { type FormEvent, useState } from 'react';
import { useParams } from 'react-router-dom';
import { type Message } from './types';

export function ChatPage() {
  const { serverId, channelId } = useParams<{
    serverId?: string;
    channelId: string;
  }>();

  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      author: 'Sistema',
      content: `Bem-vindo ao canal ${serverId ? '#' : '@'}${channelId}!`,
      timestamp: 'Hoje às 08:30',
    },
  ]);

  function handleSendMessage(e: FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;

    const newMessage: Message = {
      id: crypto.randomUUID(),
      author: 'Você',
      content: input.trim(),
      timestamp: 'Agora',
    };

    setMessages((prev) => [...prev, newMessage]);
    setInput('');
  }

  return (
    <div className="flex h-full flex-col">
      {/* Topbar do Canal */}
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-discord-input px-4 shadow-xs">
        <span className="text-xl font-bold text-discord-muted">
          {serverId ? '#' : '@'}
        </span>
        <h1 className="font-semibold text-discord-heading">{channelId}</h1>
      </header>

      {/* Feed de Mensagens */}
      <section className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.map((msg) => (
          <div key={msg.id} className="flex gap-3 rounded-md p-1 hover:bg-discord-hover/40">
            <div className="mt-0.5 h-10 w-10 shrink-0 rounded-full bg-discord-blurple" />
            <div>
              <div className="flex items-baseline gap-2">
                <span className="font-semibold text-discord-heading">{msg.author}</span>
                <span className="text-xs text-discord-muted">{msg.timestamp}</span>
              </div>
              <p className="text-sm text-discord-heading/90">{msg.content}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Campo de envio */}
      <form onSubmit={handleSendMessage} className="px-4 pb-6">
        <div className="flex items-center rounded-lg bg-discord-input px-4 py-2.5">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Conversar em ${serverId ? '#' : '@'}${channelId}`}
            className="w-full bg-transparent text-sm text-discord-heading placeholder-discord-muted outline-none"
          />
          <button
            type="submit"
            className="ml-2 rounded-md bg-discord-blurple px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-discord-blurple-hover"
          >
            Enviar
          </button>
        </div>
      </form>
    </div>
  );
}