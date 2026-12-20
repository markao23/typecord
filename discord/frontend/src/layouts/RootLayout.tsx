import { NavLink, Outlet } from "react-router-dom";
import { PATHS, TYPECORD_SERVER_ID } from "../routes/paths";
import { MOCK_SERVERS } from "../features/chat/mockData";

export function RootLayout() {
    return (
        <div className="flex h-screen w-screen overflow-hidden bg-discord-card text-discord-heading">
            <aside className="flex w-[72px] shrink-0 flex-col items-center gap-2 bg-discord-input py-3">
                <NavLink to={PATHS.ME} title="Mensagem Direta" 
                    className={({ isActive }) => 
                        `flex h-12 w-12 items-center justify-center font-bold transition-all duration-200 ${
                            isActive ? 'rounded-2xl bg-discord-blurple text-white' : 'rounded-3xl bg-discord-card text-discord-heading hover:rounded-2xl hover:bg-discord-blurple'
                        }`}
                >
                    DC
                </NavLink>
                <div className="mx-auto h-[2px] w-8 rounded-full bg-discord-card"/>
                {/* Servidor real: canais e mensagens vêm do backend. */}
                <NavLink to={`/channels/${TYPECORD_SERVER_ID}`} title="typecord"
                    className={({ isActive }) => 
                        `flex h-12 w-12 items-center justify-center font-bold transition-all duration-200 ${
                            isActive ? 'rounded-2xl bg-discord-blurple text-white' : 'rounded-3xl bg-discord-card text-discord-heading hover:rounded-2xl hover:bg-discord-blurple'
                        }`}
                >
                    TC
                </NavLink>
                {MOCK_SERVERS.map((server) => (
                    <NavLink key={server.id} to={PATHS.SERVER_CHANNEL(server.id, server.defaultChannelId)} title={server.name}
                        className={({ isActive }) => 
                        `flex h-12 w-12 items-center justify-center font-bold transition-all duration-200 ${
                            isActive ? 'rounded-2xl bg-discord-blurple text-white' : 'rounded-3xl bg-discord-card text-discord-heading hover:rounded-2xl hover:bg-discord-blurple'
                        }`}
                    >
                        {server.acronym}
                    </NavLink>
                ))}
            </aside>
            <div className="flex flex-1 overflow-hidden">
                <Outlet />
            </div>
        </div>
    )
}