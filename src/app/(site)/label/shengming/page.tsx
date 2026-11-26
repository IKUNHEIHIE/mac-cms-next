import type { Metadata } from "next";
import Link from "next/link";
import MxIcon from "@/components/site/MxIcon";
import VodBreadcrumbs from "@/components/site/VodBreadcrumbs";
import { getSiteContext } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "免责声明与观影指南" };

function isValidEmail(email: string | undefined): email is string {
  return Boolean(email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()));
}

export default async function ShengmingPage() {
  const { settings } = await getSiteContext();
  const { site } = settings;
  const email = (site.site_email || "").trim();

  return (
    <div className="mx-container space-y-6 py-5 sm:py-6">
      <VodBreadcrumbs
        items={[
          { label: "首页", href: "/" },
          { label: "免责声明与帮助", href: "/label/shengming" },
        ]}
      />

      <section className="mx-card p-5 sm:p-6 space-y-2">
        <h1 className="flex items-center gap-2 text-xl sm:text-2xl font-bold text-mx-text">
          <MxIcon name="info" className="h-6 w-6 text-mx-accent" />
          <span>免责声明与观影指南</span>
        </h1>
        <p className="text-xs sm:text-sm text-mx-muted">
          关于 {site.site_name} 的内容来源说明、版权处理渠道及设备投屏观看指引。
        </p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-5">
          <section className="mx-card p-5 sm:p-6 space-y-3">
            <h2 className="flex items-center gap-2 text-lg font-bold text-mx-text">
              <MxIcon name="flag" className="h-5 w-5 text-mx-accent" />
              <span>一、免责声明</span>
            </h2>
            <div className="space-y-2.5 text-sm leading-relaxed text-mx-text">
              <p>
                1. 本站（{site.site_name}）所有影视信息与索引均整理自互联网公开网络资源，仅用于学习、交流与个人观影参考，不用于任何商业盈利用途。
              </p>
              <p>
                2. 本站服务器不制作、不存储、不修改任何音视频媒体文件，仅提供片源信息聚合与播放线路解析跳转服务，媒体内容的版权归原权利人及来源站点所有。
              </p>
              <p>
                3. 访问者在使用本站信息时应自觉遵守所在国家及地区的法律法规；因不当使用或传播第三方资源而产生的任何后果，由访问者本人自行承担。
              </p>
            </div>
          </section>

          <section className="mx-card p-5 sm:p-6 space-y-3">
            <h2 className="flex items-center gap-2 text-lg font-bold text-mx-text">
              <MxIcon name="info" className="h-5 w-5 text-mx-accent" />
              <span>二、版权声明与侵权处理</span>
            </h2>
            <div className="space-y-2.5 text-sm leading-relaxed text-mx-text">
              <p>
                我们高度尊重知识产权与内容创作者权益。如您是相关作品的合法权利人，认为本站索引的内容涉嫌侵犯您的合法权益，请通过以下方式联系我们并附带权属证明与具体页面链接，我们将在核实后第一时间下架或屏蔽处理。
              </p>
              {site.copyright_notice ? (
                <p className="rounded-xl border border-mx-border bg-mx-soft/75 px-4 py-3 text-xs sm:text-sm text-mx-muted">
                  当前全站版权提示文案：{site.copyright_notice}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {isValidEmail(email) ? (
                  <a href={`mailto:${email}`} className="mx-pill-active px-4 py-1.5 text-xs sm:text-sm">
                    联系邮箱：{email}
                  </a>
                ) : email ? (
                  <span className="mx-pill px-4 py-1.5 text-xs sm:text-sm">
                    联系邮箱：{email}
                  </span>
                ) : null}
                <Link href="/gbook" className="mx-pill px-4 py-1.5 text-xs sm:text-sm">
                  前往留言反馈
                </Link>
              </div>
            </div>
          </section>

          <section className="mx-card p-5 sm:p-6 space-y-3">
            <h2 className="flex items-center gap-2 text-lg font-bold text-mx-text">
              <MxIcon name="tv" className="h-5 w-5 text-mx-accent" />
              <span>三、投屏观看与播放排障指南</span>
            </h2>
            <ol className="list-decimal space-y-2.5 pl-5 text-sm leading-relaxed text-mx-text">
              <li>
                <strong>确保在同一局域网：</strong>
                将手机、平板或电脑与智能电视/电视盒子连接至同一个 Wi-Fi 网络。
              </li>
              <li>
                <strong>iPhone / iPad（AirPlay 隔空播放）：</strong>
                使用 Safari 浏览器打开播放页开始播放，点击播放器右上角或控制中心的「隔空播放 / 屏幕镜像」图标，选择电视设备即可投屏。
              </li>
              <li>
                <strong>Android / 浏览器投屏（DLNA / Cast）：</strong>
                推荐使用支持视频嗅探/DLNA 的手机浏览器（如夸克、UC、Edge 或 Chrome），点击播放器菜单中的「TV / 投屏」按钮选择接收设备。
              </li>
              <li>
                <strong>卡顿或无法加载处理：</strong>
                若当前线路播放缓慢或失败，可在播放页右侧切换其他可用线路，或尝试关闭部分过度拦截媒体分片的浏览器扩展后刷新页面。
              </li>
            </ol>
          </section>
        </div>

        <aside className="lg:col-span-4 space-y-4">
          <section className="mx-card p-5 space-y-3">
            <h2 className="text-base font-bold text-mx-text">常用快捷入口</h2>
            <nav aria-label="帮助页快捷导航" className="flex flex-col gap-2">
              <Link href="/vod/show" className="mx-pill justify-between px-4 py-2 text-sm">
                <span>全部影片片库</span>
                <MxIcon name="chevronRight" className="h-4 w-4 text-mx-muted" />
              </Link>
              <Link href="/label/rank" className="mx-pill justify-between px-4 py-2 text-sm">
                <span>全站影视排行榜</span>
                <MxIcon name="chevronRight" className="h-4 w-4 text-mx-muted" />
              </Link>
              <Link href="/label/update" className="mx-pill justify-between px-4 py-2 text-sm">
                <span>今日最新更新</span>
                <MxIcon name="chevronRight" className="h-4 w-4 text-mx-muted" />
              </Link>
              <Link href="/gbook" className="mx-pill justify-between px-4 py-2 text-sm">
                <span>留言求片 / 播放报错</span>
                <MxIcon name="chevronRight" className="h-4 w-4 text-mx-muted" />
              </Link>
            </nav>
          </section>
        </aside>
      </div>
    </div>
  );
}
