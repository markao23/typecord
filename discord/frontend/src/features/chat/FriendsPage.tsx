import { Link } from 'react-router-dom';
import { PATHS } from '../../routes/paths';
import { MOCK_DMS } from './mockData';

export function FriendsPage() {
  return (
    <div className="flex h-full flex-col">
      <header className="flex h-12 shrink-0 items-center gap-4 border-b border-discord-input px-4">
        <h1 className="font-semibold text-discord-heading">Amigos</h1>
        <span className="rounded bg-discord-blurple px-2 py-0.5 text-xs font-medium text-white">
          Todos
        </span>
      </header>

      <div className="flex-1 space-y-2 p-4">
        <p className="text-xs font-semibold uppercase text-discord-muted">
          Todos os amigos — {MOCK_DMS.length}
        </p>

        {MOCK_DMS.map((friend) => (
          <Link
            key={friend.id}
            to={PATHS.DM(friend.id)}
            className="flex items-center justify-between rounded-lg border-t border-discord-hover/50 p-3 transition-colors hover:bg-discord-hover"
          >
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-full bg-discord-blurple" />
              <div>
                <p className="text-sm font-semibold text-discord-heading">{friend.name}</p>
                <p className="text-xs capitalize text-discord-muted">{friend.status}</p>
              </div>
            </div>
            <span className="text-xs font-medium text-discord-link">Enviar mensagem</span>
          </Link>
        ))}
      </div>
    </div>
  );
}