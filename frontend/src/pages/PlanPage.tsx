import { useEffect } from "react";
import { Link } from "react-router";
import hero from "../assets/plan/hero.webp";
import sake from "../assets/plan/sake.webp";
import takaharu from "../assets/plan/takaharu.webp";
import { trackPlanApply } from "../analytics";
import { INSTAGRAM_URL, INSTAGRAM_USER } from "../constants";
import { LEADS } from "../descriptions";
import { usePageMeta } from "../pageMeta";
import { PLAN_CHECKOUT_URL, PLAN_EMAIL, PLAN_LIMIT, PLAN_OPEN, PLAN_PRICE } from "../plan";
import "./PlanPage.css";

const FONT_URL = "https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@600;800&display=swap";

const FOR_WHOM = ["神社に行きたいけど、どこがいいか分からない", "調べて予定を組むのが、ちょっと面倒", "しんどい日が続いて、ひと息つきたい"];

const SAMPLE = [
  { time: "8:30", text: "東京駅を出発" },
  { time: "10:40", text: "筑波山神社にお参り" },
  { time: "12:00", text: "名物のつくばうどん" },
  { time: "15:00", text: "帰りに地酒を一杯" },
];

const STEPS = [
  "申し込みのときに、お悩み・出発駅・行きたい日を教えてください",
  "あなたに合わせてプランを作ります",
  "1週間以内に、メールでお届けします",
];

const FAQ = [
  { q: "インスタをやっていなくても大丈夫？", a: "はい。お会計で入力していただいたメールアドレスにお届けします。" },
  { q: "お酒が飲めなくても大丈夫？", a: "甘味やお茶に変えられます。" },
  { q: "予約もしてもらえますか？", a: "予約の代行はしていません。" },
  {
    q: "キャンセルできますか？",
    a: "プランを作り始める前なら、全額返金します。作り始めたあとは、お客さまのご都合による返金はできません。",
  },
];

/** 参拝プラン作成（3,000円）の LP。Instagram と神社診断の結果から来る。ヘッダー・フッターは出さない。#122 */
export default function PlanPage() {
  usePageMeta({
    title: "モヤモヤに合う参拝プラン、作ります",
    description: LEADS.plan,
    noindex: true,
    preloadImage: { url: hero },
  });
  // 明朝はこのページだけで使うので、ほかのページでは読み込まない
  useEffect(() => {
    if (document.querySelector(`link[href="${FONT_URL}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = FONT_URL;
    document.head.appendChild(link);
  }, []);

  return (
    <div className="plan">
      <header className="plan-hero">
        <img className="plan-hero__photo" src={hero} alt="" width={941} height={1672} fetchPriority="high" />
        <div className="plan-hero__body">
          <h1>
            モヤモヤ<small>に</small>合う
            <br />
            <em>参拝プラン</em>、<br />
            作ります
          </h1>
          <p className="plan-hero__lead">神社・昼ごはん・帰りの一杯まで</p>
          <Apply position="top" />
          <p className="plan-hero__limit">{PLAN_LIMIT}</p>
        </div>
      </header>

      <section className="plan-sec">
        <h2>こんな方へ</h2>
        <ul className="plan-for">
          {FOR_WHOM.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>

      <section className="plan-sec">
        <h2>こんなプランが届きます</h2>
        <div className="plan-sample">
          <p className="plan-sample__who">
            <b>見本</b>仕事で疲れた50代女性・東京駅発・土日
          </p>
          <ol>
            {SAMPLE.map((s) => (
              <li key={s.time}>
                <time>{s.time}</time>
                {s.text}
              </li>
            ))}
          </ol>
          <p className="plan-sample__note">時間は目安です</p>
        </div>
      </section>

      <section className="plan-sec">
        <h2>お届けまでの流れ</h2>
        <ol className="plan-steps">
          {STEPS.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ol>
      </section>

      <section className="plan-sec">
        <h2>作っている人</h2>
        <div className="plan-maker">
          <img src={takaharu} alt="たかはるの似顔絵" width={320} height={320} loading="lazy" />
          <div>
            <p className="plan-maker__name">たかはる</p>
            <p>神社と、参拝のあとの一杯が好きです。</p>
            <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">
              Instagram @{INSTAGRAM_USER}
            </a>
          </div>
        </div>
      </section>

      <section className="plan-price">
        <img src={sake} alt="" width={941} height={475} loading="lazy" />
        <div className="plan-price__body">
          <h2>料金</h2>
          <p className="plan-price__yen">
            {PLAN_PRICE}
            <small>（税込）</small>
          </p>
          <p className="plan-price__limit">{PLAN_LIMIT}</p>
          <Apply position="price" />
        </div>
      </section>

      <section className="plan-sec">
        <h2>よくある質問</h2>
        <dl className="plan-faq">
          {FAQ.map((f) => (
            <div key={f.q}>
              <dt>{f.q}</dt>
              <dd>{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="plan-sec plan-law" id="tokushoho">
        <h2>特定商取引法に基づく表示</h2>
        <dl>
          <Law term="販売事業者">
            氏名・住所・電話番号は、ご請求があれば遅滞なくお知らせします。下記の連絡先までご連絡ください。
          </Law>
          <Law term="屋号">神社めし呑み</Law>
          <Law term="連絡先">
            <a href={`mailto:${PLAN_EMAIL}`}>{PLAN_EMAIL}</a>
          </Law>
          <Law term="販売価格">{PLAN_PRICE}（税込）</Law>
          <Law term="価格以外の費用">通信料、当日の交通費・飲食代・初穂料などは、お客さまのご負担です。</Law>
          <Law term="お支払い方法">クレジットカードなど（Square の決済画面に表示される方法）</Law>
          <Law term="お支払い時期">お申し込み時（先払い）</Law>
          <Law term="お届け時期">お支払いから1週間以内に、メールでお届けします。</Law>
          <Law term="販売数">{PLAN_LIMIT}</Law>
          <Law term="キャンセル・返金">
            プランの作成を始める前なら、全額を返金します。作成を始めたあとは、お客さまのご都合による返金はできません。作成を始めるときに
            メールでお知らせします。内容に不備があれば、修正または返金します。
          </Law>
        </dl>
      </section>

      <footer className="plan-foot">
        <p>ご利益をお約束するものではありません</p>
        <p>
          <a href="#tokushoho">特定商取引法に基づく表示</a>
          <Link to="/privacy">プライバシーポリシー</Link>
          <Link to="/">神社めし呑み</Link>
        </p>
      </footer>
    </div>
  );
}

function Apply({ position }: { position: "top" | "price" }) {
  if (!PLAN_OPEN) return <p className="plan-apply plan-apply--closed">受付を終了しました</p>;
  return (
    <a className="plan-apply" href={PLAN_CHECKOUT_URL} onClick={() => trackPlanApply(position)}>
      <b>{PLAN_PRICE}</b>で申し込む
    </a>
  );
}

function Law({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div>
      <dt>{term}</dt>
      <dd>{children}</dd>
    </div>
  );
}
