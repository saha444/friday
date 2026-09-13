const { PrismaClient } = require('/Users/poulamisaha/coding/friday/backend/node_modules/@prisma/client');
const p = new PrismaClient();

async function main() {
  const dupNodes = await p.$queryRawUnsafe(
    'SELECT id, band_id, array_agg(DISTINCT page_id) AS pages, count(*) AS n FROM canvas_nodes GROUP BY id, band_id HAVING count(DISTINCT page_id) > 1',
  );
  const dupEdges = await p.$queryRawUnsafe(
    'SELECT id, band_id, array_agg(DISTINCT page_id) AS pages, count(*) AS n FROM canvas_edges GROUP BY id, band_id HAVING count(DISTINCT page_id) > 1',
  );
  console.log('duplicate node ids across pages:', dupNodes.length);
  for (const d of dupNodes) console.log(' node', d.id, 'band', d.band_id, 'pages', d.pages, 'rows', d.n);
  console.log('duplicate edge ids across pages:', dupEdges.length);
  for (const d of dupEdges) console.log(' edge', d.id, 'band', d.band_id, 'pages', d.pages, 'rows', d.n);
}

main().finally(() => p.$disconnect());
