import { useEffect, useRef } from "react";
import { Link, useLoaderData } from "react-router";
import lantern from "../assets/plan/lantern.webp";
import ShrineRow from "../components/list/ShrineRow";
import { INSTAGRAM_URL } from "../constants";
import { trackShindanComplete, trackShindanPlan, trackShindanShrine } from "../analytics";
import { LEADS } from "../descriptions";
import { usePageMeta } from "../pageMeta";
import { shrineHref, worryHref } from "../paths";
import { PLAN_OPEN, PLAN_PATH, PLAN_PRICE } from "../plan";
import { ANYWHERE, shindanHref, WORRY_CHOICES, type Answers, type Picks, type Region, type WorryChoice } from "../shindan";
import "./ShrineListPage.css";
import "./ShindanPage.css";

const TITLE = "モヤモヤに合う神社診断";
const QUESTIONS = 3;

export type ShindanData = { regions: Region[]; answers: Answers; picks: Picks | null };

export default function ShindanPage() {
  const { regions, answers, picks } = useLoaderData() as ShindanData;
  // Instagram から来た人のためのページなので、検索結果には出さない
  usePageMeta({ title: TITLE, description: LEADS.shindan, noindex: true, nofollow: true });

  // 質問が切り替わったら、次の見出しへフォーカスを移す（押したリンクが消えて、読み上げの位置が分からなくなるため）
  const step = picks ? `result-${picks.page}` : !answers.worry ? "worry" : answers.region === undefined ? "region" : "pref";
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    heading.current?.focus();
  }, [step]);

  const { worry, region, pref } = answers;
  return (
    <div className="container shindan">
      <div className="phead">
        <nav className="crumb" aria-label="パンくずリスト">
          <Link to="/">神社めし呑み</Link> ＞ {TITLE}
        </nav>
        <h1>{TITLE}</h1>
        {!picks && <p className="shindan__lead">{LEADS.shindan}</p>}
      </div>

      {!worry ? (
        <Question no={1} title="いま、いちばんモヤモヤしていることは？" headingRef={heading}>
          {WORRY_CHOICES.map((w) => (
            <Choice key={w.slug} to={shindanHref({ worry: w.slug })} icon={w.icon}>
              {w.text}
            </Choice>
          ))}
        </Question>
      ) : region === undefined ? (
        <Question no={2} title="どのあたりに行きたい？" back={shindanHref({})} headingRef={heading}>
          {regions.map((r) => (
            <Choice key={r.slug} to={shindanHref({ worry: worry.slug, region: r.slug })}>
              {r.name}
            </Choice>
          ))}
          <Choice to={shindanHref({ worry: worry.slug, region: ANYWHERE })}>どこでもいい</Choice>
        </Question>
      ) : region && pref === undefined ? (
        <Question
          no={3}
          title={`${region.name}のどこにする？`}
          back={shindanHref({ worry: worry.slug })}
          headingRef={heading}
        >
          {region.prefectures.map((p) => (
            <Choice key={p.slug} to={shindanHref({ worry: worry.slug, region: region.slug, pref: p.slug })}>
              {p.name}
            </Choice>
          ))}
          <Choice to={shindanHref({ worry: worry.slug, region: region.slug, pref: ANYWHERE })}>
            {region.name}ならどこでも
          </Choice>
        </Question>
      ) : (
        picks && <Result worry={worry} answers={answers} picks={picks} headingRef={heading} />
      )}
    </div>
  );
}

type HeadingRef = React.RefObject<HTMLHeadingElement | null>;

function Question({
  no,
  title,
  back,
  headingRef,
  children,
}: {
  no: number;
  title: string;
  back?: string;
  headingRef: HeadingRef;
  children: React.ReactNode;
}) {
  return (
    <section className="shindan__q" aria-labelledby="shindan-q">
      <p className="shindan__no">
        質問 {no} / {QUESTIONS}
      </p>
      <h2 id="shindan-q" ref={headingRef} tabIndex={-1}>
        {title}
      </h2>
      <ul className="shindan__choices">{children}</ul>
      {back && (
        <Link to={back} className="shindan__back">
          ‹ 前の質問に戻る
        </Link>
      )}
    </section>
  );
}

function Choice({ to, icon, children }: { to: string; icon?: string; children: React.ReactNode }) {
  return (
    <li>
      <Link to={to} className="shindan__choice">
        {icon && <i aria-hidden="true">{icon}</i>}
        <span>{children}</span>
      </Link>
    </li>
  );
}

function Result({
  worry,
  answers: { region, pref },
  picks,
  headingRef,
}: {
  worry: WorryChoice;
  answers: Answers;
  picks: Picks;
  headingRef: HeadingRef;
}) {
  const regionSlug = region?.slug ?? ANYWHERE;
  const prefSlug = pref?.slug ?? ANYWHERE;
  useEffect(() => trackShindanComplete(worry.slug, regionSlug, prefSlug), [worry.slug, regionSlug, prefSlug]);
  const onOpen = (e: React.MouseEvent) => {
    const href = (e.target as Element).closest("a")?.getAttribute("href");
    const shrine = picks.items.find((s) => shrineHref(s) === href);
    if (shrine) trackShindanShrine(shrine.id);
  };
  const place = pref?.name ?? region?.name ?? "全国";
  const next = shindanHref({
    worry: worry.slug,
    region: regionSlug,
    pref: region ? prefSlug : undefined,
    page: picks.page < picks.pages ? picks.page + 1 : 1,
  });
  // 地方だけのときは絞り込みの URL がないので、悩みだけの一覧へ
  const listHref = pref ? `/shrines?${new URLSearchParams({ worry: worry.slug, pref: pref.slug })}` : worryHref(worry.slug);
  return (
    <section className="shindan__result" aria-labelledby="shindan-result">
      <p className="shindan__no">
        {worry.text} × {place}
      </p>
      <h2 id="shindan-result" ref={headingRef} tabIndex={-1}>
        こんな日に行きたい神社{picks.items.length}社
      </h2>
      {picks.matched < picks.items.length && (
        <p className="shindan__note">
          {picks.matched > 0
            ? `「${worry.label}」で紹介している${place}の神社は、まだ${picks.matched}社です。`
            : `「${worry.label}」で紹介している${place}の神社は、まだありません。`}
          近い悩みや、ほかのエリアの神社も入れました。
        </p>
      )}
      <div className="lbody" onClick={onOpen}>
        {picks.items.map((s) => (
          <ShrineRow key={s.id} shrine={s} />
        ))}
      </div>
      <div className="shindan__actions">
        {picks.pages > 1 && (
          <Link to={next} className="btn">
            別の神社も見る
          </Link>
        )}
        <Link to="/shindan" className="btn btn--ghost">
          もう一度診断する
        </Link>
        {picks.matched > 0 && (
          <Link to={listHref} className="shindan__more">
            「{worry.label}」の神社を一覧で見る ›
          </Link>
        )}
      </div>
      {PLAN_OPEN && (
        <Link to={PLAN_PATH} className="shindan__plan" onClick={() => trackShindanPlan(worry.slug)}>
          <img src={lantern} alt="" width={320} height={320} loading="lazy" />
          <span className="shindan__plan-text">
            <b>神社に行く1日、組みます</b>
            <span>回る順番、昼ごはん、帰りの一杯まで。{PLAN_PRICE}</span>
          </span>
          <em className="btn">プランを見る</em>
        </Link>
      )}
      <p className="shindan__foot">
        気になる神社は「♡」で保存できます。悩み別の神社は{" "}
        <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">
          Instagram
        </a>{" "}
        でも紹介しています。
      </p>
    </section>
  );
}
