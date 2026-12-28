import type { ReactNode } from "react";
import { Link } from "react-router";
import { INSTAGRAM_URL } from "../constants";

type FooterLink = { label: string; to: string };

const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: "悩みから探す",
    links: [
      { label: "仕事・出世", to: "/worries/career" },
      { label: "恋愛・縁結び", to: "/worries/love" },
      { label: "縁切り", to: "/worries/enkiri" },
      { label: "金運", to: "/worries/money" },
      { label: "厄除け", to: "/worries/yakuyoke" },
    ],
  },
  {
    title: "エリアから探す",
    links: [
      { label: "港区", to: "/tokyo/minato" },
      { label: "千代田区", to: "/tokyo/chiyoda" },
      { label: "中央区", to: "/tokyo/chuo" },
      { label: "新宿区", to: "/tokyo/shinjuku" },
      { label: "渋谷区", to: "/tokyo/shibuya" },
    ],
  },
  {
    title: "神様・地酒を知る",
    links: [
      { label: "神様から探す", to: "/deities" },
      { label: "地酒から探す", to: "/sakes" },
      { label: "神様年表", to: "/timeline/deities" },
      { label: "神社年表", to: "/timeline/shrines" },
    ],
  },
  {
    title: "神社めし呑みについて",
    links: [
      { label: "このサイトについて", to: "/about" },
      { label: "Instagram", to: INSTAGRAM_URL },
      { label: "お問い合わせ", to: "/contact" },
      { label: "プライバシーポリシー", to: "/privacy" },
    ],
  },
];

const SP_LINKS: FooterLink[] = [
  { label: "悩みから探す", to: "/shrines" },
  { label: "エリアから探す", to: "/areas" },
  { label: "神様から探す", to: "/deities" },
  { label: "地酒から探す", to: "/sakes" },
  { label: "神様年表", to: "/timeline/deities" },
  { label: "神社年表", to: "/timeline/shrines" },
  { label: "このサイトについて", to: "/about" },
  { label: "Instagram", to: INSTAGRAM_URL },
];

function FLink({ link, children }: { link: FooterLink; children: ReactNode }) {
  return link.to.startsWith("http") ? (
    <a href={link.to} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ) : (
    <Link to={link.to}>{children}</Link>
  );
}

export default function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <>
      <footer className="ft">
        <div className="container">
          <div className="ft__cols">
            {COLUMNS.map((col) => (
              <div key={col.title}>
                <b>{col.title}</b>
                {col.links.map((l) => (
                  <FLink key={l.label} link={l}>{l.label}</FLink>
                ))}
              </div>
            ))}
          </div>
          <div className="ft__bt">
            <div className="logo">神社めし呑み</div>
            <small>© {year} 神社めし呑み</small>
          </div>
        </div>
      </footer>

      <footer className="ftsp">
        {SP_LINKS.map((l) => (
          <FLink key={l.label} link={l}>
            {l.label}
            <span aria-hidden="true">›</span>
          </FLink>
        ))}
        <small>© {year} 神社めし呑み</small>
      </footer>
    </>
  );
}
