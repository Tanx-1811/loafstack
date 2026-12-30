import { describe, expect, it } from 'vitest';
import { decodePart, encodePart, hmacHex, jwtSignature } from '../../src/lib/crypto.ts';
import { ROWS, runBound, runGlued } from '../../src/lib/sqlDemo.ts';

describe('phòng thí nghiệm SQL', () => {
  it('nối chuỗi: lộ hết, đốt sổ, gãy cú pháp', () => {
    expect(runGlued('Lan').rows).toHaveLength(1);
    expect(runGlued("x' OR '1'='1").rows).toHaveLength(ROWS.length);
    expect(runGlued("x' or 1=1 --").rows).toHaveLength(ROWS.length);
    expect(runGlued("x' OR '1'='2").rows).toHaveLength(0);
    expect(runGlued("x'; DROP TABLE hoa_don; --").kind).toBe('dropped');
    expect(runGlued("O'Brien").kind).toBe('syntax');
  });

  it('tham số hoá: mọi thứ chỉ là một cái tên', () => {
    expect(runBound("O'Brien").rows).toHaveLength(1);
    expect(runBound("x' OR '1'='1").rows).toHaveLength(0);
    expect(runBound("x'; DROP TABLE hoa_don; --").rows).toHaveLength(0);
  });
});

describe('chữ ký', () => {
  it('khớp với vector chuẩn RFC 4231 (trường hợp 2)', async () => {
    expect(await hmacHex('Jefe', 'what do ya want for nothing?')).toBe(
      '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843',
    );
  });

  it('khớp với JWT mẫu của jwt.io', async () => {
    const header = encodePart('{"alg":"HS256","typ":"JWT"}');
    const payload = encodePart('{"sub":"1234567890","name":"John Doe","iat":1516239022}');
    expect(await jwtSignature('your-256-bit-secret', header, payload)).toBe(
      'SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c',
    );
    expect(decodePart(encodePart('Lan ăn bánh mì'))).toBe('Lan ăn bánh mì');
  });
});
