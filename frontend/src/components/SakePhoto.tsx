import type { Photo } from "../types";
import Placeholder from "./Placeholder";

/** 地酒の写真。瓶を撮った縦長の写真は、ラベルが切れないように全体を出す（#114） */
export default function SakePhoto({ photo }: { photo: Photo }) {
  const tall = !!photo.width && !!photo.height && photo.height > photo.width;
  return <Placeholder photo={photo} className={tall ? "ph--whole" : ""} />;
}
