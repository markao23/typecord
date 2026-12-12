import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import type { AuthService, User } from "../auth/auth.service.js";

/** Tempo para o QR ser lido. Depois de lido, o mesmo prazo vale para a confirmação. */
export const QR_SESSION_TTL_MS = 2 * 60 * 1000;

/** Dados do dispositivo que escaneou, exibidos na tela de login ("Confira seu celular!"). */
export interface QrScannerProfile {
  username: string;
  email: string;
}

export type QrLoginEvent =
  | { type: "scanned"; user: QrScannerProfile }
  | { type: "approved"; token: string; user: User }
  | { type: "denied" }
  | { type: "expired" };

export interface CreatedQrSession {
  id: string;
  /** Só a tela de login conhece: é exigido para escutar os eventos da sessão. */
  secret: string;
  expiresAt: number;
}

export type QrActionResult =
  | { ok: true }
  | { ok: false; error: "not_found" | "conflict" };

interface QrSession {
  id: string;
  secret: Buffer;
  status: "pending" | "scanned";
  scannedBy: User | null;
  expiresAt: number;
  timer: NodeJS.Timeout;
}

interface QrLoginServiceDeps {
  auth: AuthService;
  /** Entrega um evento para quem está escutando a sessão (a tela de login). */
  emit: (sessionId: string, event: QrLoginEvent) => void;
  ttlMs?: number;
}

/**
 * Sessões de login por QR Code, em memória.
 *
 * Fluxo: a tela de login cria a sessão e escuta os eventos dela (Socket.IO);
 * um dispositivo autenticado escaneia, e depois aprova ou recusa. Na
 * aprovação, o servidor emite um token novo para a tela de login.
 */
export class QrLoginService {
  private readonly sessions = new Map<string, QrSession>();
  private readonly ttlMs: number;

  constructor(private readonly deps: QrLoginServiceDeps) {
    this.ttlMs = deps.ttlMs ?? QR_SESSION_TTL_MS;
  }

  create(): CreatedQrSession {
    const id = randomUUID();
    const secret = randomBytes(32);
    const expiresAt = Date.now() + this.ttlMs;

    this.sessions.set(id, {
      id,
      secret,
      status: "pending",
      scannedBy: null,
      expiresAt,
      timer: this.scheduleExpiry(id),
    });

    return { id, secret: secret.toString("base64url"), expiresAt };
  }

  canSubscribe(id: string, secret: string): boolean {
    const session = this.sessions.get(id);
    if (!session) return false;

    const given = Buffer.from(secret, "base64url");
    return (
      given.length === session.secret.length &&
      timingSafeEqual(given, session.secret)
    );
  }

  scan(id: string, user: User): QrActionResult {
    const session = this.sessions.get(id);
    if (!session) return { ok: false, error: "not_found" };

    if (session.status === "scanned") {
      // Ler de novo no mesmo dispositivo é inofensivo; outro usuário, não.
      return session.scannedBy?.id === user.id
        ? { ok: true }
        : { ok: false, error: "conflict" };
    }

    session.status = "scanned";
    session.scannedBy = user;
    this.renewExpiry(session);
    this.deps.emit(id, {
      type: "scanned",
      user: { username: user.username, email: user.email },
    });
    return { ok: true };
  }

  approve(id: string, user: User): QrActionResult {
    const session = this.takeScannedBy(id, user);
    if (!session.ok) return session;

    const token = this.deps.auth.issueToken(user.id);
    this.deps.emit(id, { type: "approved", token, user });
    return { ok: true };
  }

  deny(id: string, user: User): QrActionResult {
    const session = this.takeScannedBy(id, user);
    if (!session.ok) return session;

    this.deps.emit(id, { type: "denied" });
    return { ok: true };
  }

  /** Cancela os timers pendentes (ao desligar o servidor). */
  dispose(): void {
    for (const session of this.sessions.values()) clearTimeout(session.timer);
    this.sessions.clear();
  }

  /** Remove a sessão se ela foi escaneada por `user`; ela só pode ser usada uma vez. */
  private takeScannedBy(id: string, user: User): QrActionResult {
    const session = this.sessions.get(id);
    if (!session) return { ok: false, error: "not_found" };
    if (session.status !== "scanned" || session.scannedBy?.id !== user.id) {
      return { ok: false, error: "conflict" };
    }

    clearTimeout(session.timer);
    this.sessions.delete(id);
    return { ok: true };
  }

  private renewExpiry(session: QrSession): void {
    clearTimeout(session.timer);
    session.expiresAt = Date.now() + this.ttlMs;
    session.timer = this.scheduleExpiry(session.id);
  }

  private scheduleExpiry(id: string): NodeJS.Timeout {
    const timer = setTimeout(() => {
      if (this.sessions.delete(id)) this.deps.emit(id, { type: "expired" });
    }, this.ttlMs);
    timer.unref();
    return timer;
  }
}
