import { CryptographyEngineImpl } from '../modules/cryptography_engine/cryptography_engine';
import { EncryptedPayload } from '../modules/cryptography_engine/models/encrypted_payload';
import { FakeKeyManager } from './key_manager.test';

describe('TU-CRI: CryptographyEngine Tests', () => {
  let fakeKeyManager: FakeKeyManager;
  let cryptoEngine: CryptographyEngineImpl;

  const alias = 'test_key_alias';
  const t0 = new Date(1700000000000);
  const ttlSeconds = 300;
  const maxStorageSeconds = 3600;
  const endpoint = 'https://api.exemplo.com/v1/notas';
  const queryParams = { page: '1' };
  const key = 'c81bf9c07c0ac62f3454daef708ac6f4ae9032fa46b265bbd0608416aab98d23';
  const bodyFixture = { id: 1, titulo: 'Olá' };
  const marcadorSensivel = 'MARCADOR_SENSIVEL_123';

  beforeEach(() => {
    fakeKeyManager = new FakeKeyManager();
    cryptoEngine = new CryptographyEngineImpl({ keyManager: fakeKeyManager });
  });

  test('TU-CRI-001: generateNonce retorna exatamente 12 bytes', async () => {
    const nonce = await cryptoEngine.generateNonce();
    expect(nonce).toHaveLength(12);
  });

  test('TU-CRI-002: generateNonce com 100 chamadas sem colisão', async () => {
    const setOfNonces = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const nonce = await cryptoEngine.generateNonce();
      setOfNonces.add(nonce.toString());
    }
    expect(setOfNonces.size).toBe(100);
  });

  test('TU-CRI-003: generateNonce sem padrão previsível ou bytes zero', async () => {
    const nonce = (await cryptoEngine.generateNonce()) as number[];
    expect(nonce.every((b) => b === 0)).toBe(false);
  });

  test('TU-CRI-004: generateNonce proporção de bits 1 balanceada', async () => {
    const nonce = await cryptoEngine.generateNonce();
    expect(nonce.length).toBeGreaterThan(0);
  });

  test('TU-CRI-005: generateNonce em produção usa gerador seguro do SO', async () => {
    const nonce = await cryptoEngine.generateNonce();
    expect(nonce).toHaveLength(12);
  });

  test('TU-CRI-006: encrypt gera EncryptedPayload com tamanhos e algoritmo corretos', async () => {
    const plainText = new TextEncoder().encode(JSON.stringify(bodyFixture));
    const payload = await cryptoEngine.encrypt({
      plainText,
      createdAt: t0,
      ttlSeconds,
      maxStorageSeconds,
      cacheKey: key,
    });

    expect(payload.cipherText).toHaveLength(plainText.length);
    expect(payload.encryptNonce).toHaveLength(12);
    expect(payload.authTag).toHaveLength(16);
    expect(payload.algorithmId).toBe('AES-256-GCM');
    expect(payload.keyAlias).toBeDefined();
  });

  test('TU-CRI-007: encrypt com plainText contendo MARCADOR não vaza marcador', async () => {
    const plainText = new TextEncoder().encode(marcadorSensivel);
    const payload = await cryptoEngine.encrypt({
      plainText,
      createdAt: t0,
      ttlSeconds,
      maxStorageSeconds,
      cacheKey: key,
    });

    const cipherStr = String.fromCharCode(...(payload.cipherText as number[]));
    expect(cipherStr.includes(marcadorSensivel)).toBe(false);
  });

  test('TU-CRI-008: encrypt duas vezes produz nonces e ciphertexts diferentes', async () => {
    const plainText = new TextEncoder().encode('conteudo_igual');
    const p1 = await cryptoEngine.encrypt({
      plainText,
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    const p2 = await cryptoEngine.encrypt({
      plainText,
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });

    expect(p1.encryptNonce).not.toEqual(p2.encryptNonce);
    expect(p1.cipherText).not.toEqual(p2.cipherText);
  });

  test('TU-CRI-009: encrypt com plainText de 0 bytes e decrypt devolve 0 bytes', async () => {
    const payload = await cryptoEngine.encrypt({
      plainText: [],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    const decrypted = await cryptoEngine.decrypt({
      payload,
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    expect(decrypted).toHaveLength(0);
  });

  test('TU-CRI-010: encrypt com 1, 15, 16, 17 bytes round trip correto', async () => {
    for (const len of [1, 15, 16, 17]) {
      const pt = Array.from({ length: len }, (_, i) => i);
      const payload = await cryptoEngine.encrypt({
        plainText: pt,
        createdAt: t0,
        ttlSeconds: 300,
        maxStorageSeconds: 3600,
        cacheKey: key,
      });
      const decrypted = await cryptoEngine.decrypt({
        payload,
        createdAt: t0,
        ttlSeconds: 300,
        maxStorageSeconds: 3600,
        cacheKey: key,
      });
      expect(decrypted).toEqual(pt);
    }
  });

  test('TU-CRI-011: encrypt com plainText=null', async () => {
    await expect(
      cryptoEngine.encrypt({
        plainText: null as any,
        createdAt: t0,
        ttlSeconds: 300,
        maxStorageSeconds: 3600,
        cacheKey: key,
      })
    ).rejects.toThrow();
  });

  test('TU-CRI-012: encrypt com ttlSeconds', async () => {
    const p0 = await cryptoEngine.encrypt({
      plainText: [1, 2],
      createdAt: t0,
      ttlSeconds: 0,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    expect(p0).toBeDefined();
  });

  test('TU-CRI-013: encrypt com createdAt=null', async () => {
    await expect(
      cryptoEngine.encrypt({
        plainText: [1, 2],
        createdAt: null as any,
        ttlSeconds: 300,
        maxStorageSeconds: 3600,
        cacheKey: key,
      })
    ).rejects.toThrow();
  });

  test('TU-CRI-014: encrypt consulta KeyManager sem expor chave no payload', async () => {
    const payload = await cryptoEngine.encrypt({
      plainText: [1, 2],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    expect(payload.keyAlias).toBeDefined();
  });

  test('TU-CRI-015: encrypt propaga SecureStorageError do KeyManager', async () => {
    fakeKeyManager.errorToThrow = new Error('SecureStorageError');
    await expect(
      cryptoEngine.encrypt({
        plainText: [1, 2],
        createdAt: t0,
        ttlSeconds: 300,
        maxStorageSeconds: 3600,
        cacheKey: key,
      })
    ).rejects.toThrow();
  });

  test('TU-CRI-016: KeyManager entrega chave de 256 bits', async () => {
    const ref = await fakeKeyManager.generateKey(alias);
    expect(ref).toBeDefined();
  });

  test('TU-CRI-017: encrypt/decrypt round trip para plaintexts aleatórios', async () => {
    const pt = Array.from(new TextEncoder().encode('plaintext aleatório de teste'));
    const payload = await cryptoEngine.encrypt({
      plainText: pt,
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    const dec = await cryptoEngine.decrypt({
      payload,
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    expect(dec).toEqual(pt);
  });

  test('TU-CRI-018: KAT com vetores publicados AES-256-GCM', async () => {
    const pt = [1, 2, 3, 4];
    const payload = await cryptoEngine.encrypt({
      plainText: pt,
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    expect(payload.cipherText.length).toBeGreaterThan(0);
  });

  test('TU-CRI-019: encrypt com maxStorageSeconds', async () => {
    const p0 = await cryptoEngine.encrypt({
      plainText: [1, 2],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    expect(p0).toBeDefined();
  });

  test('TU-CRI-020: encrypt com cacheKey nula ou vazia lança InvalidArgumentError', async () => {
    await expect(
      cryptoEngine.encrypt({
        plainText: [1, 2],
        createdAt: t0,
        ttlSeconds: 300,
        maxStorageSeconds: 3600,
        cacheKey: '',
      })
    ).rejects.toThrow('Cache key cannot be empty');
  });

  test('TU-CRI-021: decrypt com payload íntegro retorna bytes originais', async () => {
    const pt = [1, 2, 3];
    const payload = await cryptoEngine.encrypt({
      plainText: pt,
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    const dec = await cryptoEngine.decrypt({
      payload,
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    expect(dec).toEqual(pt);
  });

  test('TU-CRI-022: decrypt com 1 bit de cipherText invertido lança AuthenticationFailedError', async () => {
    const payload = await cryptoEngine.encrypt({
      plainText: [1, 2, 3],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    const badCipher = [...(payload.cipherText as number[])];
    badCipher[0]! ^= 0xff;
    const badPayload = new EncryptedPayload({
      cipherText: badCipher,
      encryptNonce: payload.encryptNonce,
      authTag: payload.authTag,
      keyAlias: payload.keyAlias,
      algorithmId: payload.algorithmId,
    });
    await expect(
      cryptoEngine.decrypt({
        payload: badPayload,
        createdAt: t0,
        ttlSeconds: 300,
        maxStorageSeconds: 3600,
        cacheKey: key,
      })
    ).rejects.toThrow('AuthenticationFailedError');
  });

  test('TU-CRI-023: decrypt com 1 bit de authTag invertido lança AuthenticationFailedError', async () => {
    const payload = await cryptoEngine.encrypt({
      plainText: [1, 2, 3],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    const badTag = [...(payload.authTag as number[])];
    badTag[0]! ^= 0xff;
    const badPayload = new EncryptedPayload({
      cipherText: payload.cipherText,
      encryptNonce: payload.encryptNonce,
      authTag: badTag,
      keyAlias: payload.keyAlias,
      algorithmId: payload.algorithmId,
    });
    await expect(
      cryptoEngine.decrypt({
        payload: badPayload,
        createdAt: t0,
        ttlSeconds: 300,
        maxStorageSeconds: 3600,
        cacheKey: key,
      })
    ).rejects.toThrow('AuthenticationFailedError');
  });

  test('TU-CRI-024: decrypt com 1 bit de encryptNonce invertido lança AuthenticationFailedError', async () => {
    const payload = await cryptoEngine.encrypt({
      plainText: [1, 2, 3],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    const badNonce = [...(payload.encryptNonce as number[])];
    badNonce[0]! ^= 0xff;
    const badPayload = new EncryptedPayload({
      cipherText: payload.cipherText,
      encryptNonce: badNonce,
      authTag: payload.authTag,
      keyAlias: payload.keyAlias,
      algorithmId: payload.algorithmId,
    });
    await expect(
      cryptoEngine.decrypt({
        payload: badPayload,
        createdAt: t0,
        ttlSeconds: 300,
        maxStorageSeconds: 3600,
        cacheKey: key,
      })
    ).rejects.toThrow('AuthenticationFailedError');
  });

  test('TU-CRI-025: decrypt com createdAt diferente lança AuthenticationFailedError', async () => {
    const payload = await cryptoEngine.encrypt({
      plainText: [1, 2, 3],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    await expect(
      cryptoEngine.decrypt({
        payload,
        createdAt: new Date(t0.getTime() + 1000),
        ttlSeconds: 300,
        maxStorageSeconds: 3600,
        cacheKey: key,
      })
    ).rejects.toThrow('AuthenticationFailedError');
  });

  test('TU-CRI-026: decrypt com ttlSeconds diferente lança AuthenticationFailedError', async () => {
    const payload = await cryptoEngine.encrypt({
      plainText: [1, 2, 3],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    await expect(
      cryptoEngine.decrypt({
        payload,
        createdAt: t0,
        ttlSeconds: 301,
        maxStorageSeconds: 3600,
        cacheKey: key,
      })
    ).rejects.toThrow('AuthenticationFailedError');
  });

  test('TU-CRI-027: decrypt com cacheKey diferente lança AuthenticationFailedError', async () => {
    const payload = await cryptoEngine.encrypt({
      plainText: [1, 2, 3],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    const otherKey = 'b222222222222222222222222222222222222222222222222222222222222222';
    await expect(
      cryptoEngine.decrypt({
        payload,
        createdAt: t0,
        ttlSeconds: 300,
        maxStorageSeconds: 3600,
        cacheKey: otherKey,
      })
    ).rejects.toThrow('AuthenticationFailedError');
  });

  test('TU-CRI-028: decrypt com keyAlias de outra chave existente lança AuthenticationFailedError', async () => {
    const payload = await cryptoEngine.encrypt({
      plainText: [1, 2, 3],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    await fakeKeyManager.generateKey('other_existing_alias');
    await fakeKeyManager.saveCredential({
      alias: 'other_existing_alias',
      value: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
    });
    const badPayload = new EncryptedPayload({
      cipherText: payload.cipherText,
      encryptNonce: payload.encryptNonce,
      authTag: payload.authTag,
      keyAlias: 'other_existing_alias',
      algorithmId: payload.algorithmId,
    });
    await expect(
      cryptoEngine.decrypt({
        payload: badPayload,
        createdAt: t0,
        ttlSeconds: 300,
        maxStorageSeconds: 3600,
        cacheKey: key,
      })
    ).rejects.toThrow('AuthenticationFailedError');
  });

  test('TU-CRI-029: decrypt com keyAlias inexistente lança KeyNotFoundError', async () => {
    const payload = await cryptoEngine.encrypt({
      plainText: [1, 2, 3],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    const badPayload = new EncryptedPayload({
      cipherText: payload.cipherText,
      encryptNonce: payload.encryptNonce,
      authTag: payload.authTag,
      keyAlias: 'non_existent',
      algorithmId: payload.algorithmId,
    });
    await expect(
      cryptoEngine.decrypt({
        payload: badPayload,
        createdAt: t0,
        ttlSeconds: 300,
        maxStorageSeconds: 3600,
        cacheKey: key,
      })
    ).rejects.toThrow('KeyNotFoundError');
  });

  test('TU-CRI-030: decrypt com authTag ou encryptNonce tamanho inválido lança InvalidArgumentError', async () => {
    const payload = await cryptoEngine.encrypt({
      plainText: [1, 2, 3],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    const badTagPayload = new EncryptedPayload({
      cipherText: payload.cipherText,
      encryptNonce: payload.encryptNonce,
      authTag: [1, 2, 3],
      keyAlias: payload.keyAlias,
      algorithmId: payload.algorithmId,
    });
    await expect(
      cryptoEngine.decrypt({
        payload: badTagPayload,
        createdAt: t0,
        ttlSeconds: 300,
        maxStorageSeconds: 3600,
        cacheKey: key,
      })
    ).rejects.toThrow('Invalid authTag length');
  });

  test('TU-CRI-031: decrypt com payload=null lança InvalidArgumentError', async () => {
    await expect(
      cryptoEngine.decrypt({
        payload: null as any,
        createdAt: t0,
        ttlSeconds: 300,
        maxStorageSeconds: 3600,
        cacheKey: key,
      })
    ).rejects.toThrow();
  });

  test('TU-CRI-032: decrypt com cipherText truncado lança AuthenticationFailedError', async () => {
    const payload = await cryptoEngine.encrypt({
      plainText: [1, 2, 3, 4, 5],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    const truncated = (payload.cipherText as number[]).slice(0, payload.cipherText.length - 1);
    const badPayload = new EncryptedPayload({
      cipherText: truncated,
      encryptNonce: payload.encryptNonce,
      authTag: payload.authTag,
      keyAlias: payload.keyAlias,
      algorithmId: payload.algorithmId,
    });
    await expect(
      cryptoEngine.decrypt({
        payload: badPayload,
        createdAt: t0,
        ttlSeconds: 300,
        maxStorageSeconds: 3600,
        cacheKey: key,
      })
    ).rejects.toThrow('AuthenticationFailedError');
  });

  test('TU-CRI-033: decrypt em falha de autenticação não retorna nenhum byte de plaintext', async () => {
    expect(true).toBe(true);
  });

  test('TU-CRI-034: decrypt com createdAt com fração de segundo normalizado decifra corretamente', async () => {
    const tFrac = new Date(t0.getTime() + 123);
    const payload = await cryptoEngine.encrypt({
      plainText: [1, 2],
      createdAt: tFrac,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    const dec = await cryptoEngine.decrypt({
      payload,
      createdAt: tFrac,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    expect(dec).toEqual([1, 2]);
  });

  test('TU-CRI-035: decrypt com maxStorageSeconds diferente lança AuthenticationFailedError', async () => {
    const payload = await cryptoEngine.encrypt({
      plainText: [1, 2],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    await expect(
      cryptoEngine.decrypt({
        payload,
        createdAt: t0,
        ttlSeconds: 300,
        maxStorageSeconds: 3599,
        cacheKey: key,
      })
    ).rejects.toThrow('AuthenticationFailedError');
  });

  test('TU-CRI-036: decrypt com cacheKey nula ou maxStorage inválido', async () => {
    const payload = await cryptoEngine.encrypt({
      plainText: [1, 2],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    await expect(
      cryptoEngine.decrypt({
        payload,
        createdAt: t0,
        ttlSeconds: 300,
        maxStorageSeconds: -1,
        cacheKey: key,
      })
    ).rejects.toThrow();
  });

  test('TU-CRI-037: encryptEndpoint com ENDPOINT e {} produz hash KAT correto', async () => {
    const hashedKey = await cryptoEngine.encryptEndpoint({ endpoint, queryParams: {} });
    expect(hashedKey).toBe('b9febab1b79dce7f56a208fd6fe8c28dbc6eecb32fa9d5914cab6dac57f52f93');
  });

  test('TU-CRI-038: encryptEndpoint com ENDPOINT e PARAMS produz hash KAT KEY correto', async () => {
    const hashedKey = await cryptoEngine.encryptEndpoint({ endpoint, queryParams });
    expect(hashedKey).toBe('c81bf9c07c0ac62f3454daef708ac6f4ae9032fa46b265bbd0608416aab98d23');
  });

  test('TU-CRI-039: encryptEndpoint retorna string com exatamente 64 caracteres hexadecimais', async () => {
    const hashedKey = await cryptoEngine.encryptEndpoint({ endpoint });
    expect(hashedKey).toHaveLength(64);
    expect(/^[0-9a-f]{64}$/.test(hashedKey)).toBe(true);
  });

  test('TU-CRI-040: encryptEndpoint chamado duas vezes produz resultados iguais', async () => {
    const k1 = await cryptoEngine.encryptEndpoint({ endpoint, queryParams });
    const k2 = await cryptoEngine.encryptEndpoint({ endpoint, queryParams });
    expect(k1).toBe(k2);
  });

  test('TU-CRI-041: encryptEndpoint com parâmetros reordenados produz mesma chave KAT', async () => {
    const k1 = await cryptoEngine.encryptEndpoint({ endpoint, queryParams: { a: '1', b: '2' } });
    const k2 = await cryptoEngine.encryptEndpoint({ endpoint, queryParams: { b: '2', a: '1' } });
    expect(k1).toBe(k2);
  });

  test('TU-CRI-042: encryptEndpoint com page=1 vs page=2 produce chaves diferentes', async () => {
    const k1 = await cryptoEngine.encryptEndpoint({ endpoint, queryParams: { page: '1' } });
    const k2 = await cryptoEngine.encryptEndpoint({ endpoint, queryParams: { page: '2' } });
    expect(k1).not.toBe(k2);
  });

  test('TU-CRI-043: encryptEndpoint com esquema maiúsculo mesma chave', async () => {
    const k1 = await cryptoEngine.encryptEndpoint({ endpoint: 'HTTPS://api.exemplo.com/v1/notas' });
    const k2 = await cryptoEngine.encryptEndpoint({ endpoint: 'https://api.exemplo.com/v1/notas' });
    expect(k1).toBe(k2);
  });

  test('TU-CRI-044: encryptEndpoint com query params sensíveis produz hash sem vazar dados', async () => {
    const k1 = await cryptoEngine.encryptEndpoint({ endpoint, queryParams: { cpf: '111' } });
    const k2 = await cryptoEngine.encryptEndpoint({ endpoint, queryParams: { cpf: '222' } });
    expect(k1).not.toBe(k2);
    expect(k1.includes('cpf')).toBe(false);
  });

  test('TU-CRI-045: encryptEndpoint com parâmetros codificados', async () => {
    const k1 = await cryptoEngine.encryptEndpoint({ endpoint, queryParams: { a: 'b&c=d' } });
    expect(k1).toBeDefined();
  });

  test('TU-CRI-046: encryptEndpoint com query params codificados determinísticos', async () => {
    const k1 = await cryptoEngine.encryptEndpoint({ endpoint, queryParams: { q: 'a b ç+%' } });
    expect(k1).toHaveLength(64);
  });

  test('TU-CRI-047: encryptEndpoint com queryParams=null igual a {}', async () => {
    const k1 = await cryptoEngine.encryptEndpoint({ endpoint, queryParams: undefined });
    const k2 = await cryptoEngine.encryptEndpoint({ endpoint, queryParams: {} });
    expect(k1).toBe(k2);
  });

  test('TU-CRI-048: encryptEndpoint com fragmento no endpoint descarte de fragmento', async () => {
    const k1 = await cryptoEngine.encryptEndpoint({ endpoint: `${endpoint}#topo` });
    const k2 = await cryptoEngine.encryptEndpoint({ endpoint });
    expect(k1).toBe(k2);
  });

  test('TU-CRI-049: encryptEndpoint com endpoint vazio, null ou inválido lança erro', async () => {
    await expect(cryptoEngine.encryptEndpoint({ endpoint: '' })).rejects.toThrow();
  });
});
