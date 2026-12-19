/**
 * Chamadas HTTP ao backend. Em desenvolvimento o Vite repassa `/api` para ele
 * (ver vite.config.ts), então todas as URLs são relativas.
 */

export class ApiError extends Error {
  readonly status: number;
  /** Erros por campo, quando o backend manda (ex.: cadastro). */
  readonly fieldErrors: Record<string, string[] | undefined>;

  constructor(
    status: number,
    message: string,
    fieldErrors: Record<string, string[] | undefined> = {},
  ) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

interface RequestOptions {
  method?: "GET" | "POST";
  body?: unknown;
  token?: string | null;
}

export async function apiRequest<T>(
  path: string,
  { method = "GET", body, token }: RequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["content-type"] = "application/json";
  if (token) headers.authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Sem conexão com o servidor.");
  }

  if (response.status === 204) return undefined as T;

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.message ?? "Algo deu errado. Tente de novo.",
      data?.errors ?? {},
    );
  }
  return data as T;
}
