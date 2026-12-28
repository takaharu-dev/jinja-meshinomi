import { Link } from "react-router";

const TABS = [
  { label: "神様年表", to: "/timeline/deities" },
  { label: "神社年表", to: "/timeline/shrines" },
];

/** 年表の上に出す、2つの年表の切り替え */
export default function TimelineNav({ current }: { current: string }) {
  return (
    <nav className="tltabs" aria-label="年表の切り替え">
      {TABS.map((t) => (
        <Link key={t.to} to={t.to} aria-current={t.to === current ? "page" : undefined}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
