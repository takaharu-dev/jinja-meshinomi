import { useState, type ReactNode } from "react";
import "./Accordion.css";

/**
 * 開いている項目。ページを移って戻ったときに、開いていたところをそのままにするために、
 * ページを読み込み直すまで覚えておく（最初の描画は、書き出した HTML と同じ「全部閉じた状態」になる）
 */
const opened = new Set<string>();

/** 開閉できる1項目。details/summary なので JS がなくても開閉でき、中のリンクは HTML に残る（#116） */
export default function Accordion({ id, title, note, className = "", children }: { id: string; title: ReactNode; note?: string; className?: string; children: ReactNode }) {
  const [open] = useState(() => opened.has(id));
  return (
    <details
      className={`acc ${className}`}
      open={open}
      onToggle={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.currentTarget.open) opened.add(id);
        else opened.delete(id);
      }}
    >
      <summary>
        {title}
        {note && <small>{note}</small>}
      </summary>
      {children}
    </details>
  );
}
