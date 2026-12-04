#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/1a660a464251375cca11a60aca804de5c5e937a795c4bb438d0ef109472ee270/contract';
import startContract from '../../snapshots/1a660a464251375cca11a60aca804de5c5e937a795c4bb438d0ef109472ee270/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/e60f6a5a9df6f3a8a42d2ec0c1e03eaea3ee4642d5b8b67d2dfe282ba0ab8d3d/contract';
import endContract from '../../snapshots/e60f6a5a9df6f3a8a42d2ec0c1e03eaea3ee4642d5b8b67d2dfe282ba0ab8d3d/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'AstrologerApplication',
        column: col('experienceYears', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'AstrologerApplication',
        column: col('hasPhoto', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'AstrologerApplication',
        column: col('languages', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'AstrologerApplication',
        column: col('phone', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'AstrologerApplication',
        column: col('photo', 'bytea', { codecRef: { codecId: 'pg/bytea@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'AstrologerApplication',
        column: col('specialities', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
