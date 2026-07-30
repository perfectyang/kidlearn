import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "字芽 - 小学生识字",
    short_name: "字芽",
    description: "拍下生活里的文字，建立识字库，并练习拼音发音、拼读与书写。",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f8f3",
    theme_color: "#4e755b",
    lang: "zh-CN",
  };
}
