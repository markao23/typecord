import { useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import { ApiError } from "../../services/api";
import { MESSAGE_MAX_LENGTH } from "../../services/chat";

interface MessageComposerProps {
  channelName: string;
  onSend: (content: string) => Promise<void>;
}

export function MessageComposer({ channelName, onSend }: MessageComposerProps) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  async function submit() {
    const content = text.trim();
    if (!content) return;

    // Limpa na hora para dar a sensação de envio instantâneo; devolve o texto se falhar.
    setText("");
    setError("");
    try {
      await onSend(content);
    } catch (err) {
      setText(content);
      setError(err instanceof ApiError ? err.message : "Não foi possível enviar a mensagem.");
    }
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void submit();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter envia; Shift+Enter quebra a linha (como no Discord).
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void submit();
    }
  }

  const remaining = MESSAGE_MAX_LENGTH - text.length;

  return (
    <form onSubmit={handleSubmit} className="shrink-0 px-4 pb-6">
      {error && (
        <p role="alert" className="mb-1 text-sm text-discord-danger">
          {error}
        </p>
      )}
      <div className="flex items-end gap-2 rounded-lg bg-discord-composer px-4 py-2.5">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={1}
          maxLength={MESSAGE_MAX_LENGTH}
          placeholder={`Conversar em #${channelName}`}
          aria-label={`Mensagem para #${channelName}`}
          className="flex-1 resize-none bg-transparent outline-none text-[#dbdee1] placeholder:text-discord-muted/70 max-h-48 [field-sizing:content]"
        />
        {remaining < 200 && (
          <span className={`text-xs ${remaining < 0 ? "text-discord-danger" : "text-discord-muted"}`}>
            {remaining}
          </span>
        )}
        <button
          type="submit"
          disabled={!text.trim()}
          className="shrink-0 px-3 h-8 rounded bg-discord-blurple hover:bg-discord-blurple-hover disabled:opacity-40 disabled:cursor-not-allowed text-sm font-medium text-white cursor-pointer"
        >
          Enviar
        </button>
      </div>
    </form>
  );
}
