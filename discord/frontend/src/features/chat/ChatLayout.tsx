import { Outlet } from "react-router-dom";
import { ChannelSidebar } from "./components/ChannelSidebar";

export function ChatLayout() {
    return (
        <>
            <ChannelSidebar /> 
            <main className="flex flex-1 flex-col bg-discord-card">
                <Outlet />
            </main>
        </>
    )
}