#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/3e5721ed5bcb7ba920682fcfc2edccd99238b746e7e7402f4c52627c7f595c56/contract';
import startContract from '../../snapshots/3e5721ed5bcb7ba920682fcfc2edccd99238b746e7e7402f4c52627c7f595c56/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/f3f962008cf8efcfb5bcee6da3f214c151f1edb26da4879c27fcf6d413d0994c/contract';
import endContract from '../../snapshots/f3f962008cf8efcfb5bcee6da3f214c151f1edb26da4879c27fcf6d413d0994c/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  primaryKey,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'IndirectBooking',
        columns: [
          col('astrologerId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('callType', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-temporal@1', typeParams: { precision: 3 } },
          }),
          col('customerName', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('endsAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-temporal@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('startsAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-temporal@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'IndirectBooking_callType_check_b6916e36',
            "\"callType\" IN ('normal', 'urgent', 'subscription')",
          ),
        ],
      }),
      this.createIndex({
        schema: 'public',
        table: 'IndirectBooking',
        index: 'IndirectBooking_astrologerId_idx_e78e3c7e',
        columns: ['astrologerId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'IndirectBooking',
        foreignKey: {
          name: 'IndirectBooking_astrologerId_fkey',
          columns: ['astrologerId'],
          references: { schema: 'public', table: 'Astrologer', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
