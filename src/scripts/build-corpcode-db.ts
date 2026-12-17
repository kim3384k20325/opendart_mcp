// 이미지 빌드 시점에 기업코드 DB를 미리 만든다.
//
// Render Free처럼 디스크가 재시작마다 초기화되는 환경에서는 런타임에 만든
// cache.db가 사라져, 잠들었다 깰 때마다 기업코드를 다시 내려받아야 했다.
// 빌드 때 만들어 이미지에 넣어 두면 서버가 깨자마자 바로 검색할 수 있다.
//
// API 키는 Docker BuildKit secret(/run/secrets/opendart_api_key)으로만 받는다.
// 이미지 레이어나 빌드 기록에 키가 남지 않는다.
// 키가 없거나 다운로드에 실패하면 경고만 남기고 넘어간다(그 경우 런타임에 기존처럼 받음).

import fs from 'fs';
import path from 'path';
import { SqliteCache } from '../db/cache.js';
import { OpenDartClient } from '../api/client.js';

const SECRET_FILE = '/run/secrets/opendart_api_key';

function readApiKey(): string | null {
  try {
    const fromFile = fs.readFileSync(SECRET_FILE, 'utf8').trim();
    if (fromFile) return fromFile;
  } catch {
    // secret이 마운트되지 않음
  }
  const fromEnv = (process.env.OPENDART_API_KEY || '').trim();
  return fromEnv || null;
}

async function main() {
  const dir = process.env.OPENDART_CACHE_DIR || '/app/data';
  const dbPath = path.join(dir, 'cache.db');

  const apiKey = readApiKey();
  if (!apiKey) {
    console.warn('[build-corpcode-db] OPENDART API key secret not provided. Skipping; corp codes will be downloaded at runtime.');
    return;
  }

  const cache = new SqliteCache(dbPath);
  const client = new OpenDartClient(apiKey, cache);
  try {
    await client.syncCorpCodes();
    const hit = cache.searchCorpCodes('005930');
    console.log(`[build-corpcode-db] Corp code DB ready at ${dbPath} (005930 -> ${hit[0]?.corp_name ?? 'not found'})`);
  } catch (e: any) {
    // 키 값이 오류 메시지에 섞여 나오지 않도록 메시지만 출력
    console.warn(`[build-corpcode-db] Failed to build corp code DB: ${String(e?.message ?? e).replace(apiKey, '***')}`);
  }
}

main();
