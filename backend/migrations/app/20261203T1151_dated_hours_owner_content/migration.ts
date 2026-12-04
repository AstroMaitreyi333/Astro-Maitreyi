#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/03cf03005bc8a8feb754d20613b48c0c1756cf202c85cf29fd6296dd9b9efe34/contract';
import endContract from '../../snapshots/03cf03005bc8a8feb754d20613b48c0c1756cf202c85cf29fd6296dd9b9efe34/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/e60f6a5a9df6f3a8a42d2ec0c1e03eaea3ee4642d5b8b67d2dfe282ba0ab8d3d/contract';
import startContract from '../../snapshots/e60f6a5a9df6f3a8a42d2ec0c1e03eaea3ee4642d5b8b67d2dfe282ba0ab8d3d/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, lit, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'DatedAvailability',
        columns: [
          col('astrologerId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('date', 'date', { notNull: true, codecRef: { codecId: 'pg/date-temporal@1' } }),
          col('hours', 'jsonb', { notNull: true, codecRef: { codecId: 'pg/jsonb@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'PanchangEntry',
        columns: [
          col('date', 'date', { notNull: true, codecRef: { codecId: 'pg/date-temporal@1' } }),
          col('fields', 'jsonb', { notNull: true, codecRef: { codecId: 'pg/jsonb@1' } }),
        ],
        constraints: [primaryKey(['date'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'Astrologer',
        column: col('calendarStartedAt', 'timestamptz(3)', {
          notNull: true,
          default: fn('now()'),
          codecRef: { codecId: 'pg/timestamptz-temporal@1', typeParams: { precision: 3 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Astrologer',
        column: col('deleted', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'SiteNotice',
        column: col('hasImage', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'SiteNotice',
        column: col('image', 'bytea', { codecRef: { codecId: 'pg/bytea@1' } }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'DatedAvailability',
        constraint: 'DatedAvailability_astrologerId_date_key',
        columns: ['astrologerId', 'date'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'DatedAvailability',
        index: 'DatedAvailability_astrologerId_idx_e78e3c7e',
        columns: ['astrologerId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'DatedAvailability',
        foreignKey: {
          name: 'DatedAvailability_astrologerId_fkey',
          columns: ['astrologerId'],
          references: { schema: 'public', table: 'Astrologer', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
