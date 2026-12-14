import { ensureVodSearchIndex, rebuildVodSearchIndex } from "../src/lib/searchIndex";
import { prisma } from "../src/lib/db";

async function main() {
  const t0 = Date.now();
  await ensureVodSearchIndex();
  let lastLogged = 0;
  await rebuildVodSearchIndex((processed) => {
    if (processed - lastLogged >= 15000) {
      lastLogged = processed;
      console.log(`已处理 ${processed} 条有效影片... (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    }
  });
  const [[idxCount], [ngramCount], [tagCount]] = await Promise.all([
    prisma.$queryRaw<{ c: bigint }[]>`SELECT COUNT(*) AS c FROM mac_vod_search_idx`,
    prisma.$queryRaw<{ c: bigint }[]>`SELECT COUNT(*) AS c FROM mac_vod_ngram`,
    prisma.$queryRaw<{ c: bigint }[]>`SELECT COUNT(*) AS c FROM mac_vod_tag`,
  ]);
  console.log(
    `搜索与筛选索引已就绪：search_idx=${Number(idxCount?.c || 0)}，ngram=${Number(ngramCount?.c || 0)}，tag=${Number(tagCount?.c || 0)}（耗时 ${((Date.now() - t0) / 1000).toFixed(1)}s）`,
  );
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
