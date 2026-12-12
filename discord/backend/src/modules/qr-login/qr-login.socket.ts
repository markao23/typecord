import { z } from "zod";
import type { SocketServer } from "../../realtime/socket.js";
import type { QrLoginEvent, QrLoginService } from "./qr-login.service.js";

const subscribePayload = z.object({ id: z.string(), secret: z.string() });

const qrRoom = (sessionId: string) => `qr:${sessionId}`;

/** A tela de login entra na sala da sessão para receber os eventos dela. */
export function registerQrLoginSocket(io: SocketServer, qrLogin: QrLoginService) {
  io.on("connection", (socket) => {
    socket.on("qr:subscribe", async (payload, ack) => {
      const respond = typeof ack === "function" ? ack : () => {};
      const parsed = subscribePayload.safeParse(payload);

      if (!parsed.success || !qrLogin.canSubscribe(parsed.data.id, parsed.data.secret)) {
        return respond({ ok: false, error: "invalid_session" });
      }

      await socket.join(qrRoom(parsed.data.id));
      respond({ ok: true });
    });
  });
}

export function emitQrLoginEvent(
  io: SocketServer,
  sessionId: string,
  event: QrLoginEvent,
) {
  const room = io.to(qrRoom(sessionId));

  switch (event.type) {
    case "scanned":
      room.emit("qr:scanned", { user: event.user });
      break;
    case "approved":
      room.emit("qr:approved", { token: event.token, user: event.user });
      break;
    case "denied":
      room.emit("qr:denied");
      break;
    case "expired":
      room.emit("qr:expired");
      break;
  }
}
