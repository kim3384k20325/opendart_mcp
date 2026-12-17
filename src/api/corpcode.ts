// 기업코드(CORPCODE.xml) 저메모리 파서
//
// 이전 방식은 fast-xml-parser로 11만여 건 전체를 객체 트리로 만든 뒤 DB에 넣어서
// 힙 사용량이 250MB를 넘었다(Render Free 인스턴스에서 OOM).
// 여기서는 <list> 블록을 앞에서부터 하나씩 잘라 읽고 곧바로 넘겨준다.
// 메모리에는 XML 원문 문자열 하나와 현재 처리 중인 한 건만 남는다.

export interface CorpCodeRow {
  corp_code: string;
  corp_name: string;
  stock_code: string;
  modify_date: string;
}

const ENTITY: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decodeEntities(s: string): string {
  if (s.indexOf('&') === -1) return s;
  return s.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (m, ent: string) => {
    if (ent[0] === '#') {
      const code = ent[1] === 'x' || ent[1] === 'X' ? parseInt(ent.slice(2), 16) : parseInt(ent.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITY[ent] ?? m;
  });
}

function tagValue(block: string, tag: string): string {
  const open = `<${tag}>`;
  const start = block.indexOf(open);
  if (start === -1) return '';
  const from = start + open.length;
  const end = block.indexOf(`</${tag}>`, from);
  if (end === -1) return '';
  return decodeEntities(block.slice(from, end).trim());
}

/** XML 문자열에서 <list> 항목을 한 건씩 꺼낸다. */
export function* iterateCorpCodes(xml: string): Generator<CorpCodeRow> {
  let pos = 0;
  for (;;) {
    const start = xml.indexOf('<list>', pos);
    if (start === -1) return;
    const end = xml.indexOf('</list>', start);
    if (end === -1) return;
    const block = xml.slice(start + 6, end);
    pos = end + 7;
    yield {
      corp_code: tagValue(block, 'corp_code'),
      corp_name: tagValue(block, 'corp_name'),
      stock_code: tagValue(block, 'stock_code'),
      modify_date: tagValue(block, 'modify_date'),
    };
  }
}

/** DART 오류 응답(<status>가 000이 아님)이면 메시지를 돌려준다. */
export function dartErrorMessage(xml: string): string | null {
  const head = xml.slice(0, 2000);
  if (head.indexOf('<list>') !== -1) return null;
  const status = tagValue(head, 'status');
  if (status && status !== '000') {
    return `OpenDART error ${status}: ${tagValue(head, 'message')}`;
  }
  return null;
}
