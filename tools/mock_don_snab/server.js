#!/usr/bin/env node
/**
 * Local stand-in for symfony_don_snab citizen-appeals API.
 * Usage: node server.js
 * Point DON_SNAB_API_URL=http://host.docker.internal:8099 (from php container).
 */
const http = require('node:http');
const { URL } = require('node:url');

const PORT = Number(process.env.PORT || 8099);
const API_KEY = process.env.DON_SNAB_API_KEY || 'your-secret-key';

// 1x1 PNG
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const now = () => new Date().toISOString();

/** @type {Map<number, object>} */
const appeals = new Map();
/** @type {Map<number, { content: Buffer, mimeType: string, originalName: string }>} */
const files = new Map();

function seed() {
  const createdAt = now();
  const samples = [
    {
      id: 1,
      publicId: 'CA-2026-0001',
      fio: 'Иванов Иван Иванович',
      phone: '+7 (949) 111-22-33',
      email: 'ivanov@example.com',
      appealType: 'waste_pickup_schedule',
      city: 'donetsk',
      address: 'ул. Артёма, 1',
      message: 'Не вывезли мусор по графику.',
      replyTo: 'phone',
      status: 'new',
      adminComment: null,
      createdAt,
      updatedAt: createdAt,
      fileIds: [101],
    },
    {
      id: 2,
      publicId: 'CA-2026-0002',
      fio: 'Петрова Мария Сергеевна',
      phone: '+7 (949) 222-33-44',
      email: null,
      appealType: 'container_site_improvement',
      city: 'makeyevka',
      address: 'пр. Ленина, 10',
      message: 'Нужен ремонт контейнерной площадки.',
      replyTo: 'email',
      status: 'in_progress',
      adminComment: 'Передано в филиал',
      createdAt,
      updatedAt: createdAt,
      fileIds: [],
    },
    {
      id: 3,
      publicId: 'CA-2026-0003',
      fio: 'Сидоров Алексей',
      phone: null,
      email: 'sidorov@example.com',
      appealType: 'recalculation',
      city: 'mariupol',
      address: 'ул. Морская, 5',
      message: 'Прошу перерасчёт за июнь.',
      replyTo: 'email',
      status: 'done',
      adminComment: 'Перерасчёт выполнен',
      createdAt,
      updatedAt: createdAt,
      fileIds: [102],
    },
  ];

  for (const sample of samples) {
    appeals.set(sample.id, sample);
  }

  files.set(101, {
    content: TINY_PNG,
    mimeType: 'image/png',
    originalName: 'photo.png',
  });
  files.set(102, {
    content: Buffer.from('%PDF-1.1\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n'),
    mimeType: 'application/pdf',
    originalName: 'scan.pdf',
  });
}

function serializeAppeal(appeal, { withFiles = false } = {}) {
  const base = {
    id: appeal.id,
    publicId: appeal.publicId,
    fio: appeal.fio,
    phone: appeal.phone,
    email: appeal.email,
    appealType: appeal.appealType,
    city: appeal.city,
    address: appeal.address,
    message: appeal.message,
    replyTo: appeal.replyTo,
    status: appeal.status,
    adminComment: appeal.adminComment,
    createdAt: appeal.createdAt,
    updatedAt: appeal.updatedAt,
  };

  if (!withFiles) {
    return base;
  }

  return {
    ...base,
    files: (appeal.fileIds || []).map((fileId) => {
      const file = files.get(fileId);
      return {
        id: fileId,
        url: `/api/citizen-appeals/files/${fileId}`,
        originalName: file?.originalName ?? `file-${fileId}`,
        mimeType: file?.mimeType ?? 'application/octet-stream',
        fileSize: file?.content.length ?? 0,
      };
    }),
  };
}

function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
  });
  res.end(payload);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function unauthorized(res) {
  json(res, 401, { error: { message: 'Unauthorized' } });
}

function listAppeals(url) {
  let items = [...appeals.values()];
  const status = url.searchParams.get('status');
  const city = url.searchParams.get('city');
  const appealType = url.searchParams.get('appealType');
  const search = (url.searchParams.get('search') || '').trim().toLowerCase();
  const dateFrom = url.searchParams.get('dateFrom');
  const dateTo = url.searchParams.get('dateTo');

  if (status) items = items.filter((a) => a.status === status);
  if (city) items = items.filter((a) => a.city === city);
  if (appealType) items = items.filter((a) => a.appealType === appealType);
  if (search) {
    items = items.filter(
      (a) => a.fio.toLowerCase().includes(search) || a.address.toLowerCase().includes(search),
    );
  }
  if (dateFrom) items = items.filter((a) => a.createdAt.slice(0, 10) >= dateFrom);
  if (dateTo) items = items.filter((a) => a.createdAt.slice(0, 10) <= dateTo);

  const sort = url.searchParams.get('sort') || 'id';
  const order = (url.searchParams.get('order') || 'desc').toLowerCase() === 'asc' ? 1 : -1;
  items.sort((a, b) => {
    const av = a[sort] ?? a.id;
    const bv = b[sort] ?? b.id;
    if (av < bv) return -1 * order;
    if (av > bv) return 1 * order;
    return 0;
  });

  const page = Math.max(1, Number(url.searchParams.get('page') || 1));
  const limit = Math.max(1, Math.min(100, Number(url.searchParams.get('limit') || 20)));
  const total = items.length;
  const pages = Math.max(1, Math.ceil(total / limit));
  const slice = items.slice((page - 1) * limit, page * limit);

  return {
    data: slice.map((a) => serializeAppeal(a)),
    pagination: { page, limit, total, pages },
  };
}

seed();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  const key = req.headers['x-api-key'];
  if (key !== API_KEY) {
    unauthorized(res);
    return;
  }

  try {
    if (req.method === 'GET' && url.pathname === '/api/citizen-appeals') {
      json(res, 200, listAppeals(url));
      return;
    }

    const oneMatch = url.pathname.match(/^\/api\/citizen-appeals\/(\d+)$/);
    if (oneMatch) {
      const id = Number(oneMatch[1]);
      const appeal = appeals.get(id);
      if (!appeal) {
        json(res, 404, { error: { message: 'Not found' } });
        return;
      }

      if (req.method === 'GET') {
        json(res, 200, { data: serializeAppeal(appeal, { withFiles: true }) });
        return;
      }

      if (req.method === 'PATCH') {
        const raw = await readBody(req);
        let body;
        try {
          body = JSON.parse(raw || '{}');
        } catch {
          json(res, 422, { error: { message: 'Invalid JSON' } });
          return;
        }

        if (body.status != null) {
          if (!['new', 'in_progress', 'done'].includes(body.status)) {
            json(res, 422, { error: { message: 'Недопустимый статус' } });
            return;
          }
          appeal.status = body.status;
        }
        if (Object.prototype.hasOwnProperty.call(body, 'adminComment')) {
          appeal.adminComment = body.adminComment;
        }
        appeal.updatedAt = now();
        appeals.set(id, appeal);
        json(res, 200, { data: serializeAppeal(appeal, { withFiles: true }) });
        return;
      }
    }

    const fileMatch = url.pathname.match(/^\/api\/citizen-appeals\/files\/(\d+)$/);
    if (req.method === 'GET' && fileMatch) {
      const fileId = Number(fileMatch[1]);
      const file = files.get(fileId);
      if (!file) {
        json(res, 404, { error: { message: 'File not found' } });
        return;
      }

      const download = url.searchParams.get('download') === '1';
      const disposition = download
        ? `attachment; filename="${file.originalName}"`
        : `inline; filename="${file.originalName}"`;

      res.writeHead(200, {
        'Content-Type': file.mimeType,
        'Content-Disposition': disposition,
        'Content-Length': file.content.length,
      });
      res.end(file.content);
      return;
    }

    json(res, 404, { error: { message: 'Not found' } });
  } catch (err) {
    json(res, 500, { error: { message: err instanceof Error ? err.message : 'Internal error' } });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`mock_don_snab listening on http://0.0.0.0:${PORT}`);
});
