// Idempotent catalog seed from the existing content pack only.
// Usage: DATABASE_URL=... npm run db:seed   (run after db:migrate)
import pg from 'pg';
import { buildSeedRows } from './rows.ts';

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('db:seed: DATABASE_URL is not set. Example: postgres://user:pass@localhost:5432/dbname');
    process.exit(1);
  }

  const rows = buildSeedRows();
  const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 5000 });
  await client.connect();
  try {
    await client.query('BEGIN');

    for (const r of rows.catalogVersions) {
      await client.query('INSERT INTO catalog_versions (version) VALUES ($1) ON CONFLICT (version) DO NOTHING', [
        r.version,
      ]);
    }

    for (const r of rows.journeys) {
      await client.query(
        `INSERT INTO journeys (id, name, subtitle, sort_order) VALUES ($1,$2,$3,$4)
         ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, subtitle = EXCLUDED.subtitle, sort_order = EXCLUDED.sort_order`,
        [r.id, r.name, r.subtitle, r.sort_order],
      );
    }

    for (const r of rows.contentSources) {
      await client.query(
        `INSERT INTO content_sources (id, label, citation, verification) VALUES ($1,$2,$3,$4)
         ON CONFLICT (id) DO UPDATE SET label = EXCLUDED.label, citation = EXCLUDED.citation, verification = EXCLUDED.verification`,
        [r.id, r.label, r.citation, r.verification],
      );
    }

    // Worlds first with revealed_by_level_id NULL (the FK needs levels), then levels, then the link.
    for (const r of rows.worlds) {
      await client.query(
        `INSERT INTO worlds (id, journey_id, name, topics, availability, revealed_by_level_id, icon, palette, map_x, map_y)
         VALUES ($1,$2,$3,$4,$5,NULL,$6,$7::jsonb,$8,$9)
         ON CONFLICT (id) DO UPDATE SET journey_id = EXCLUDED.journey_id, name = EXCLUDED.name,
           topics = EXCLUDED.topics, availability = EXCLUDED.availability, icon = EXCLUDED.icon,
           palette = EXCLUDED.palette, map_x = EXCLUDED.map_x, map_y = EXCLUDED.map_y`,
        [r.id, r.journey_id, r.name, r.topics, r.availability, r.icon, r.palette, r.map_x, r.map_y],
      );
    }

    for (const r of rows.levels) {
      await client.query(
        `INSERT INTO levels (id, world_id, sort_order, title, objective_text, activity_type, min_items, max_items, no_review_star, objective_rule)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb)
         ON CONFLICT (id) DO UPDATE SET world_id = EXCLUDED.world_id, sort_order = EXCLUDED.sort_order,
           title = EXCLUDED.title, objective_text = EXCLUDED.objective_text, activity_type = EXCLUDED.activity_type,
           min_items = EXCLUDED.min_items, max_items = EXCLUDED.max_items,
           no_review_star = EXCLUDED.no_review_star, objective_rule = EXCLUDED.objective_rule`,
        [
          r.id, r.world_id, r.sort_order, r.title, r.objective_text, r.activity_type,
          r.min_items, r.max_items, r.no_review_star, r.objective_rule,
        ],
      );
    }

    for (const r of rows.worlds) {
      await client.query('UPDATE worlds SET revealed_by_level_id = $2 WHERE id = $1', [r.id, r.revealed_by_level_id]);
    }

    for (const r of rows.contentItems) {
      await client.query(
        `INSERT INTO content_items (id, title, prompt, meaning, hint, group_key, source_id, review_status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, prompt = EXCLUDED.prompt, meaning = EXCLUDED.meaning,
           hint = EXCLUDED.hint, group_key = EXCLUDED.group_key, source_id = EXCLUDED.source_id,
           review_status = EXCLUDED.review_status`,
        [r.id, r.title, r.prompt, r.meaning, r.hint, r.group_key, r.source_id, r.review_status],
      );
    }

    // Remove stale links for seeded levels, then re-insert.
    await client.query('DELETE FROM level_items WHERE level_id = ANY($1::text[])', [rows.levels.map((l) => l.id)]);
    for (const r of rows.levelItems) {
      await client.query('INSERT INTO level_items (level_id, item_id, role, position) VALUES ($1,$2,$3,$4)', [
        r.level_id, r.item_id, r.role, r.position,
      ]);
    }

    for (const r of rows.companionLines) {
      await client.query(
        `INSERT INTO companion_lines (key, locale, text, mood, review_status) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (key, locale) DO UPDATE SET text = EXCLUDED.text, mood = EXCLUDED.mood, review_status = EXCLUDED.review_status`,
        [r.key, r.locale, r.text, r.mood, r.review_status],
      );
    }

    await client.query('COMMIT');
    console.log(
      `db:seed: ok. ${rows.journeys.length} journeys, ${rows.worlds.length} worlds, ${rows.levels.length} levels, ` +
        `${rows.contentItems.length} items, ${rows.levelItems.length} level items, ${rows.companionLines.length} companion lines.`,
    );
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    await client.end().catch(() => {});
  }
}

main().catch((err) => {
  console.error(`db:seed: failed. ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
