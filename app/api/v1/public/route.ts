import { NextResponse } from 'next/server';
import firebaseConfig from '@/firebase-applet-config.json';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, x-api-key',
};

interface FirestoreValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  timestampValue?: string;
}

function decodeDoc(fields?: Record<string, FirestoreValue>): Record<string, unknown> {
  if (!fields) return {};
  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(fields)) {
    if (key === 'ownerId') continue; // Do not leak internal ownerId publicly
    if (val.stringValue !== undefined) result[key] = val.stringValue;
    else if (val.integerValue !== undefined) result[key] = Number(val.integerValue);
    else if (val.doubleValue !== undefined) result[key] = val.doubleValue;
    else if (val.booleanValue !== undefined) result[key] = val.booleanValue;
    else if (val.timestampValue !== undefined) result[key] = val.timestampValue;
  }
  return result;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  const { projectId, firestoreDatabaseId, apiKey } = firebaseConfig;
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${firestoreDatabaseId}/documents`;

  try {
    const [settingsRes, itemsRes] = await Promise.all([
      fetch(`${baseUrl}/public_settings/main?key=${apiKey}`, { cache: 'no-store' }),
      fetch(`${baseUrl}:runQuery?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'items' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'status' },
                op: 'EQUAL',
                value: { stringValue: 'published' },
              },
            },
            limit: 50,
          },
        }),
      }),
    ]);

    let site: Record<string, unknown> | null = null;
    if (settingsRes.ok) {
      const settingsJson = await settingsRes.json();
      site = decodeDoc(settingsJson.fields);
    }

    const items: Record<string, unknown>[] = [];
    if (itemsRes.ok) {
      const rows = (await itemsRes.json()) as Array<{
        document?: { name: string; fields?: Record<string, FirestoreValue> };
      }>;
      for (const row of rows) {
        if (row.document) {
          const id = row.document.name.split('/').pop() ?? '';
          items.push({ id, ...decodeDoc(row.document.fields) });
        }
      }
    }

    return NextResponse.json(
      {
        site,
        items,
        count: items.length,
        fetchedAt: new Date().toISOString(),
      },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error: 'Failed to fetch public site payload',
        detail: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
