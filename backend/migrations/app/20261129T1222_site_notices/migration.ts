#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/1a660a464251375cca11a60aca804de5c5e937a795c4bb438d0ef109472ee270/contract';
import endContract from '../../snapshots/1a660a464251375cca11a60aca804de5c5e937a795c4bb438d0ef109472ee270/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/8586a646e882eabfcbe552a9917b9e4e854b56234913ff04c7b7af10966380f6/contract';
import startContract from '../../snapshots/8586a646e882eabfcbe552a9917b9e4e854b56234913ff04c7b7af10966380f6/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'SiteNotice',
        columns: [
          col('enabled', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('message', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('revision', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
