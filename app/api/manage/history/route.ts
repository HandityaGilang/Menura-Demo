import { requireUser } from '@/lib/auth';
import { failure, HttpError, json, privateHeaders } from '@/lib/http';
import { dailyOrders } from '@/lib/manage';
import { statusLabels, timeLabel } from '@/lib/shared';

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const search = new URL(request.url).searchParams;
    const csv = search.get('format') === 'csv';
    if (user.role !== 'OWNER' || !user.businessId || user.business?.plan !== 'PRO' ||
      (csv ? !user.business.reports : !user.business.ordering && !user.business.reports)) {
      throw new HttpError(403, 'Riwayat atau laporan belum tersedia untuk akun ini.');
    }
    const result = await dailyOrders(user.businessId, search.get('date') ?? undefined);
    const aggregate = await dailyReport(user.businessId, result.day, csv || Boolean(user.business.reports));
    if (!csv) return json({ ...result, sales: aggregate });
    const escape = (data: string | number) => {
      let value = String(data);
      if (/^[=+@\-\t\r\n]/.test(value)) value = "'" + value;
      return '"' + value.replaceAll('"', '""') + '"';
    };
    const rows = [
      ['Tanggal', 'Waktu dibuat (WIB)', 'Kode', 'Meja', 'Status', 'Nilai pesanan (IDR)', 'Penjualan selesai hari ini (IDR)'],
      ...result.orders.map(order => [
        result.day, timeLabel(order.createdAt.toISOString()), order.code, order.tableLabel, statusLabels[order.status], order.total, ''
      ]),
      [result.day, '', '', '', 'Total penjualan', '', aggregate?.total ?? 0]
    ];
    return new Response('\ufeff' + rows.map(row => row.map(escape).join(',')).join('\r\n'), { headers: {
      ...privateHeaders, 'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="menura-' + result.day + '.csv"'
    } });
  } catch (error) { return failure(error); }
}

async function dailyReport(businessId: string, date: string, enabled: boolean) {
  if (!enabled) return null;
  const [{ db }, { jakartaDay }] = await Promise.all([import('@/lib/db'), import('@/lib/orders')]);
  const { start, end } = jakartaDay(date);
  const result = await db.order.aggregate({
    where: { businessId, events: { some: { status: 'COMPLETED', createdAt: { gte: start, lt: end } } } },
    _sum: { total: true }, _count: true
  });
  return { total: result._sum.total ?? 0, count: result._count };
}

