const DIFFICULTY_MAX = 3;

/** きつさ（例：★★☆）。読み上げでは「きつさ 3段階中2」 */
export default function Difficulty({ level }: { level: number }) {
  return (
    <span className="fstars" role="img" aria-label={`きつさ ${DIFFICULTY_MAX}段階中${level}`}>
      {"★".repeat(level)}
      {"☆".repeat(Math.max(0, DIFFICULTY_MAX - level))}
    </span>
  );
}
