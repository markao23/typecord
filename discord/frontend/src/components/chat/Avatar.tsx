const COLORS = ["#5865f2", "#3ba55c", "#faa61a", "#ed4245", "#eb459e", "#00a8fc", "#9b59b6"];

/** Cor fixa por usuário: a mesma pessoa sempre tem a mesma cor. */
function colorFor(username: string): string {
  let hash = 0;
  for (const char of username) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return COLORS[hash % COLORS.length];
}

export function Avatar({ username, size = 40 }: { username: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="shrink-0 rounded-full grid place-items-center font-semibold text-white select-none"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        backgroundColor: colorFor(username),
      }}
    >
      {username.charAt(0).toUpperCase()}
    </span>
  );
}
