import type { ReactNode } from "react";
import { Link } from "react-router";
import type { ArticleBlock, ArticleText, ShrineItem } from "../types";
import { shrineHref } from "../paths";
import Placeholder from "./Placeholder";
import SakePhoto from "./SakePhoto";
import Difficulty from "./Difficulty";
import "./ArticleBody.css";

const plain = (text: ArticleText[] = []) => text.map((t) => t.text).join("");

/** 飾り（太字・リンク）のついた文字。改行は CSS の white-space で出す */
function Inline({ text }: { text: ArticleText[] }) {
  return (
    <>
      {text.map((t, i) => {
        const body: ReactNode = t.bold ? <strong>{t.text}</strong> : t.text;
        if (!t.href) return <span key={i}>{body}</span>;
        return t.href.startsWith("/") ? (
          <Link key={i} to={t.href}>
            {body}
          </Link>
        ) : (
          <a key={i} href={t.href} target="_blank" rel="noopener noreferrer">
            {body}
          </a>
        );
      })}
    </>
  );
}

function ShrineCard({ shrine: s }: { shrine: ShrineItem }) {
  return (
    <Link to={shrineHref(s)} className={s.image ? "artcard" : "artcard artcard--text"}>
      {s.image && <Placeholder photo={s.image} sizes="(max-width: 767px) 120px, 200px" />}
      <span className="artcard__in">
        <small>{s.area.label}</small>
        <b>{s.name}</b>
        {s.catch && <span>{s.catch}</span>}
        {s.access && <small>{s.access}</small>}
        <em>神社のページを見る ›</em>
      </span>
    </Link>
  );
}

function Block({ block: b, id }: { block: ArticleBlock; id?: string }) {
  switch (b.type) {
    case "heading": {
      const H = b.level === 3 ? "h3" : "h2";
      return (
        <H id={id}>
          <Inline text={b.text ?? []} />
        </H>
      );
    }
    case "paragraph":
      return (
        <p>
          <Inline text={b.text ?? []} />
        </p>
      );
    case "list": {
      const L = b.ordered ? "ol" : "ul";
      return (
        <L>
          {b.items?.map((t, i) => (
            <li key={i}>
              <Inline text={t} />
            </li>
          ))}
        </L>
      );
    }
    case "quote":
      return (
        <blockquote>
          {b.items?.map((t, i) => (
            <p key={i}>
              <Inline text={t} />
            </p>
          ))}
        </blockquote>
      );
    case "rule":
      return <hr />;
    case "photo":
      return b.photo ? (
        <figure>
          <Placeholder photo={b.photo} className="artbody__photo" sizes="(max-width: 767px) 100vw, 720px" />
          {b.photo.alt && <figcaption>{b.photo.alt}</figcaption>}
        </figure>
      ) : null;
    case "shrine":
      return b.shrine ? <ShrineCard shrine={b.shrine} /> : null;
    case "sake":
      return b.sake ? (
        <div className={b.sake.image ? "artcard" : "artcard artcard--text"}>
          {b.sake.image && <SakePhoto photo={b.sake.image} />}
          <span className="artcard__in">
            <small>{`${b.sake.place}の地酒`}</small>
            <b>{b.sake.name}</b>
            <small>{`蔵元：${b.sake.brewery}`}</small>
            {b.sake.description.map((p) => (
              <span key={p}>{p}</span>
            ))}
          </span>
        </div>
      ) : null;
    case "levels":
      return (
        <ul className="artlevels">
          {b.levels?.map((l) => (
            <li key={l.shrine.id}>
              <Link to={shrineHref(l.shrine)}>{l.shrine.name}</Link>
              <small>{l.shrine.area.label}</small>
              <Difficulty level={l.difficulty} />
            </li>
          ))}
        </ul>
      );
    default:
      return null; // 新しい部品が先に API から来ても、ページは壊さない
  }
}

/** 管理画面で自由に書いた記事の本文（#130）。大きい見出しが2つ以上あれば、はじめの文章のあとに目次を出す */
export default function ArticleBody({ blocks }: { blocks: ArticleBlock[] }) {
  const headings = blocks.flatMap((b, i) => (b.type === "heading" && b.level !== 3 ? [{ i, id: `s-${i}`, text: plain(b.text) }] : []));
  const toc = headings.length >= 2 && (
    <nav className="arttoc" aria-label="目次">
      <b>目次</b>
      <ul>
        {headings.map((h) => (
          <li key={h.id}>
            <a href={`#${h.id}`}>{h.text}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
  const first = headings[0]?.i ?? blocks.length;
  const render = (b: ArticleBlock, i: number) => <Block key={i} block={b} id={b.type === "heading" ? `s-${i}` : undefined} />;
  return (
    <div className="artbody">
      {blocks.slice(0, first).map(render)}
      {toc}
      {blocks.slice(first).map((b, n) => render(b, first + n))}
    </div>
  );
}
