import { CHAT_ROOM, type SocketServer } from "../../realtime/socket.js";
import type { ChatEvent } from "./chat.service.js";

/** Repassa os eventos do chat para todos os sockets autenticados. */
export function emitChatEvent(io: SocketServer, event: ChatEvent) {
  const room = io.to(CHAT_ROOM);

  switch (event.type) {
    case "message":
      room.emit("chat:message", event.message);
      break;
    case "channel-created":
      room.emit("chat:channel-created", event.channel);
      break;
  }
}
