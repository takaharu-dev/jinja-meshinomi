import { useLoaderData } from "react-router";
import type { TopResponse } from "../types";
import Hero from "../components/top/Hero";
import PopularShrines from "../components/top/PopularShrines";
import Features from "../components/top/Features";
import AreaList from "../components/top/AreaList";
import RecentLogs from "../components/top/RecentLogs";
import InstagramBanner from "../components/top/InstagramBanner";
import { usePageMeta } from "../pageMeta";
import { websiteJsonLd } from "../structuredData";
import "./TopPage.css";

export default function TopPage() {
  const data = useLoaderData() as TopResponse;
  usePageMeta({ jsonLd: [websiteJsonLd()] });
  // 特集・参拝記録がまだないときは、空の枠を出さない（#98）
  const hasFeature = Boolean(data.mainFeature?.id);
  const hasLogs = (data.recentLogs?.length ?? 0) > 0;

  return (
    <>
      <Hero worries={data.worries} />
      <div className="container tb-body">
        <PopularShrines shrines={data.popular} />
        {hasFeature && <Features main={data.mainFeature} subs={data.subFeatures ?? []} />}
        {hasLogs ? (
          <div className="tb-two">
            <AreaList groups={data.areaGroups} />
            <RecentLogs logs={data.recentLogs} />
          </div>
        ) : (
          <AreaList groups={data.areaGroups} />
        )}
        <InstagramBanner user={data.instagramUser} />
      </div>
    </>
  );
}
