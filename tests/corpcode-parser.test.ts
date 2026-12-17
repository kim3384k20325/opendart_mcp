import { describe, it, expect } from 'vitest';
import { iterateCorpCodes, dartErrorMessage } from '../src/api/corpcode.js';

describe('iterateCorpCodes', () => {
  it('reads each <list> entry and decodes XML entities', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?><result>
      <list><corp_code>00113997</corp_code><corp_name>롯데에너지머티리얼즈</corp_name>
        <corp_eng_name>LOTTE</corp_eng_name><stock_code>020150</stock_code><modify_date>20240101</modify_date></list>
      <list><corp_code>00999999</corp_code><corp_name>S&amp;T모티브 &#xAC00;</corp_name>
        <stock_code> </stock_code><modify_date>20230101</modify_date></list>
    </result>`;
    const rows = [...iterateCorpCodes(xml)];
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({ corp_code: '00113997', corp_name: '롯데에너지머티리얼즈', stock_code: '020150', modify_date: '20240101' });
    expect(rows[1].corp_name).toBe('S&T모티브 가');
    expect(rows[1].stock_code).toBe('');
  });

  it('returns nothing for empty input', () => {
    expect([...iterateCorpCodes('<result></result>')]).toHaveLength(0);
  });
});

describe('dartErrorMessage', () => {
  it('detects an error response', () => {
    expect(dartErrorMessage('<result><status>010</status><message>등록되지 않은 키입니다.</message></result>'))
      .toBe('OpenDART error 010: 등록되지 않은 키입니다.');
  });
  it('ignores a normal list', () => {
    expect(dartErrorMessage('<result><status>000</status><list><corp_code>1</corp_code></list></result>')).toBeNull();
  });
});
