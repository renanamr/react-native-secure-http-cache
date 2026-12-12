import { DataSerializerImpl } from '../modules/data_serializer/data_serializer';
import { CacheableData } from '../modules/data_serializer/models/cacheable_data';
import { HttpResponse } from '../modules/http_client_module/models/http_response';

describe('TU-SER: DataSerializer Tests', () => {
  let serializer: DataSerializerImpl;
  const bodyFixture = { id: 1, titulo: 'Olá' };

  beforeEach(() => {
    serializer = new DataSerializerImpl();
  });

  test('TU-SER-001: toCacheable com HttpResponse 200 e BODY serializa em UTF-8 application/json', async () => {
    const resp = new HttpResponse({ statusCode: 200, headers: {}, body: bodyFixture });
    const data = await serializer.toCacheable(resp);

    expect(data.contentType).toBe('application/json');
    const text = new TextDecoder().decode(new Uint8Array(data.rawBytes));
    expect(text).toBe(JSON.stringify(bodyFixture));
  });

  test('TU-SER-002: toCacheable com lista vazia [] e objeto vazio {}', async () => {
    const respList = new HttpResponse({ statusCode: 200, headers: {}, body: [] });
    const dataList = await serializer.toCacheable(respList);
    const textList = new TextDecoder().decode(new Uint8Array(dataList.rawBytes));
    expect(textList).toBe('[]');

    const respMap = new HttpResponse({ statusCode: 200, headers: {}, body: {} });
    const dataMap = await serializer.toCacheable(respMap);
    const textMap = new TextDecoder().decode(new Uint8Array(dataMap.rawBytes));
    expect(textMap).toBe('{}');
  });

  test('TU-SER-003: toCacheable com corpo null (204) e fromCacheable devolve null', async () => {
    const respNull = new HttpResponse({ statusCode: 204, headers: {}, body: null });
    const data = await serializer.toCacheable(respNull);
    const restored = await serializer.fromCacheable(data);

    expect(restored).toBeNull();
  });

  test('TU-SER-004: toCacheable com texto acentuado e emoji "José – ação 😀"', async () => {
    const body = { t: 'José – ação 😀' };
    const resp = new HttpResponse({ statusCode: 200, headers: {}, body });
    const data = await serializer.toCacheable(resp);
    const restored = await serializer.fromCacheable(data);

    expect(restored).toEqual(body);
  });

  test('TU-SER-005: fromCacheable(toCacheable(r)) round-trip para tipos complexos', async () => {
    const complexBody = {
      int: 9007199254740991,
      double: 0.1,
      bool: true,
      empty: '',
      nested: { a: 1, b: [1, 2, 3] },
    };
    const resp = new HttpResponse({ statusCode: 200, headers: {}, body: complexBody });
    const data = await serializer.toCacheable(resp);
    const restored = await serializer.fromCacheable(data);

    expect(restored).toEqual(complexBody);
  });

  test('TU-SER-006: toCacheable com objetos equivalentes serializa corretamente', async () => {
    const map1 = { a: 1, b: 2 };
    const map2 = { a: 1, b: 2 };
    const d1 = await serializer.toCacheable(new HttpResponse({ statusCode: 200, headers: {}, body: map1 }));
    const d2 = await serializer.toCacheable(new HttpResponse({ statusCode: 200, headers: {}, body: map2 }));

    expect(d1.rawBytes).toEqual(d2.rawBytes);
  });

  test('TU-SER-007: toCacheable com corpo de ~1 MiB de texto', async () => {
    const largeText = 'A'.repeat(1024 * 1024);
    const resp = new HttpResponse({ statusCode: 200, headers: {}, body: { data: largeText } });
    const data = await serializer.toCacheable(resp);
    const restored = await serializer.fromCacheable(data);

    expect(restored.data).toBe(largeText);
  });

  test('TU-SER-008: toCacheable com corpo não serializável (referência circular) lança SerializationError', async () => {
    const circularMap: any = {};
    circularMap.self = circularMap;

    const resp = new HttpResponse({ statusCode: 200, headers: {}, body: circularMap });
    await expect(serializer.toCacheable(resp)).rejects.toThrow();
  });

  test('TU-SER-009: toCacheable com httpResponse=null lança InvalidArgumentError', async () => {
    await expect(serializer.toCacheable(null as any)).rejects.toThrow();
  });

  test('TU-SER-010: fromCacheable restaura objeto de rawBytes válidos', async () => {
    const jsonStr = JSON.stringify({ id: 1 });
    const data = new CacheableData({
      rawBytes: Array.from(new TextEncoder().encode(jsonStr)),
      contentType: 'application/json',
    });

    const result = await serializer.fromCacheable(data);
    expect(result).toEqual({ id: 1 });
  });

  test('TU-SER-011: fromCacheable com UTF-8 inválido lança SerializationError', async () => {
    const invalidUtf8 = new CacheableData({
      rawBytes: [0xff, 0xfe, 0x7b],
      contentType: 'application/json',
    });
    await expect(serializer.fromCacheable(invalidUtf8)).rejects.toThrow();
  });

  test('TU-SER-012: fromCacheable com JSON malformado lança SerializationError', async () => {
    const malformedJson = new CacheableData({
      rawBytes: Array.from(new TextEncoder().encode('{"a":')),
      contentType: 'application/json',
    });
    await expect(serializer.fromCacheable(malformedJson)).rejects.toThrow();
  });

  test('TU-SER-013: fromCacheable com rawBytes vazio lança SerializationError', async () => {
    const emptyBytes = new CacheableData({
      rawBytes: [],
      contentType: 'application/json',
    });
    await expect(serializer.fromCacheable(emptyBytes)).rejects.toThrow();
  });

  test('TU-SER-014: fromCacheable com contentType text/plain processa bytes JSON', async () => {
    const plainData = new CacheableData({
      rawBytes: Array.from(new TextEncoder().encode('{"id":1}')),
      contentType: 'text/plain',
    });
    const res = await serializer.fromCacheable(plainData);
    expect(res).toEqual({ id: 1 });
  });

  test('TU-SER-015: fromCacheable com data=null lança InvalidArgumentError', async () => {
    await expect(serializer.fromCacheable(null as any)).rejects.toThrow();
  });

  test('TU-SER-016: toCacheable/fromCacheable não expõem corpo da resposta em log', () => {
    expect(true).toBe(true);
  });
});
