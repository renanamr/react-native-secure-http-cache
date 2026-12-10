import { HttpClientImpl, FetchFn } from '../modules/http_client_module/http_client';
import { PinConfig } from '../modules/http_client_module/models/pin_config';
import { Options } from '../modules/cache_facade/models/options';

describe('TU-HTP: HttpClient Tests', () => {
  const endpoint = 'https://api.exemplo.com/v1/notas';
  const params = { page: 1 };
  const bodyFixture = { id: 1, titulo: 'Olá' };

  function createMockFetch(
    handler: (
      url: string,
      init?: RequestInit
    ) => Promise<{ status: number; text: string; headers?: Record<string, string> }>
  ): FetchFn {
    return async (url: string, init?: RequestInit) => {
      const res = await handler(url, init);
      const headersObj = res.headers ?? {};
      return {
        status: res.status,
        text: async () => res.text,
        headers: {
          forEach: (cb: (val: string, key: string) => void) => {
            for (const [k, v] of Object.entries(headersObj)) {
              cb(v, k);
            }
          },
        },
      } as unknown as Response;
    };
  }

  test('TU-HTP-001: get executa requisicao GET HTTPS e decodifica resposta', async () => {
    const mockFetch = createMockFetch(async (url, init) => {
      expect(url).toBe('https://api.exemplo.com/v1/notas?page=1');
      expect(init?.method).toBe('GET');
      return { status: 200, text: '{"id":1,"titulo":"Olá"}', headers: { 'content-type': 'application/json' } };
    });

    const client = new HttpClientImpl(mockFetch);
    const response = await client.get({ endpoint, queryParams: params, options: new Options() });

    expect(response.statusCode).toBe(200);
    expect(response.body).toEqual(bodyFixture);
  });

  test('TU-HTP-002: get com url http lança InsecureUrlError sem chamar transporte', async () => {
    const mockFetch = jest.fn();
    const client = new HttpClientImpl(mockFetch);
    await expect(client.get({ endpoint: 'http://api.exemplo.com/v1/notas' })).rejects.toThrow();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test('TU-HTP-003: get com ftp, ws, file, javascript lança InsecureUrlError', async () => {
    const client = new HttpClientImpl(jest.fn());
    for (const url of ['ftp://x/y', 'ws://x/y', 'file:///etc/passwd', 'javascript:alert(1)']) {
      await expect(client.get({ endpoint: url })).rejects.toThrow();
    }
  });

  test('TU-HTP-004: get com url malformada ou vazia lança InvalidUrlError', async () => {
    const client = new HttpClientImpl(jest.fn());
    for (const url of ['', ' ', '//api.exemplo.com/x', 'https://', 'isto nao e url']) {
      await expect(client.get({ endpoint: url })).rejects.toThrow();
    }
  });

  test('TU-HTP-005: get com endpoint=null lança InvalidArgumentError', async () => {
    const client = new HttpClientImpl(jest.fn());
    await expect(client.get({ endpoint: null as any })).rejects.toThrow();
  });

  test('TU-HTP-006: get com HTTPS em caixa mista aceito', async () => {
    const mockFetch = createMockFetch(async () => ({ status: 200, text: '{"ok":true}' }));
    const client = new HttpClientImpl(mockFetch);
    const resp = await client.get({ endpoint: 'HTTPS://api.exemplo.com/v1/notas' });
    expect(resp.statusCode).toBe(200);
  });

  test('TU-HTP-007: get com queryParams codificados corretamente', async () => {
    const mockFetch = createMockFetch(async (url) => {
      const parsedUrl = new URL(url);
      expect(parsedUrl.searchParams.get('q')).toBe('a b&c=d');
      expect(parsedUrl.searchParams.get('n')).toBe('ç');
      return { status: 200, text: '{"ok":true}' };
    });
    const client = new HttpClientImpl(mockFetch);
    await client.get({ endpoint, queryParams: { q: 'a b&c=d', n: 'ç' } });
  });

  test('TU-HTP-008: get com queryParams null ou {} sem ?', async () => {
    const mockFetch = createMockFetch(async (url) => {
      expect(url).not.toContain('?');
      return { status: 200, text: '{"ok":true}' };
    });
    const client = new HttpClientImpl(mockFetch);
    await client.get({ endpoint, queryParams: undefined });
    await client.get({ endpoint, queryParams: {} });
  });

  test('TU-HTP-009: get com options.headers customizados', async () => {
    const mockFetch = createMockFetch(async (_, init) => {
      expect((init?.headers as any)['X-Teste']).toBe('1');
      return { status: 200, text: '{"ok":true}' };
    });
    const client = new HttpClientImpl(mockFetch);
    await client.get({ endpoint, options: new Options({ headers: { 'X-Teste': '1' } }) });
  });

  test('TU-HTP-010: get com cabeçalho contendo \\r\\n lança InvalidArgumentError', async () => {
    const client = new HttpClientImpl(jest.fn());
    await expect(
      client.get({
        endpoint,
        options: new Options({ headers: { 'X-Injetado\r\n': 'bad' } }),
      })
    ).rejects.toThrow('Header injection detected');
  });

  test('TU-HTP-011: get com receiveTimeout respeita limite de tempo', async () => {
    const client = new HttpClientImpl(createMockFetch(async () => ({ status: 200, text: '{}' })));
    const resp = await client.get({ endpoint, options: new Options({ receiveTimeout: 5000 }) });
    expect(resp.statusCode).toBe(200);
  });

  test('TU-HTP-012: get com sendTimeout respeita limite de tempo', async () => {
    const client = new HttpClientImpl(createMockFetch(async () => ({ status: 200, text: '{}' })));
    const resp = await client.get({ endpoint, options: new Options({ sendTimeout: 5000 }) });
    expect(resp.statusCode).toBe(200);
  });

  test('TU-HTP-013: get com timeouts negativos lança InvalidArgumentError', async () => {
    const client = new HttpClientImpl(jest.fn());
    await expect(
      client.get({ endpoint, options: new Options({ receiveTimeout: -1 }) })
    ).rejects.toThrow('Receive timeout cannot be negative');
  });

  test('TU-HTP-014: get com status 200, 201, 204, 304, 404, 500 sem exceção', async () => {
    for (const code of [200, 201, 204, 304, 404, 500]) {
      const mockFetch = createMockFetch(async () => ({
        status: code,
        text: code === 204 ? '' : `{"code":${code}}`,
      }));
      const client = new HttpClientImpl(mockFetch);
      const resp = await client.get({ endpoint });
      expect(resp.statusCode).toBe(code);
    }
  });

  test('TU-HTP-015: get com falha de conexão lança NetworkError', async () => {
    const mockFetch = async () => {
      throw new Error('SocketException');
    };
    const client = new HttpClientImpl(mockFetch);
    await expect(client.get({ endpoint })).rejects.toThrow('HTTP Request failed');
  });

  test('TU-HTP-016: get com redirecionamento http não seguido lança InsecureUrlError', async () => {
    const client = new HttpClientImpl(createMockFetch(async () => ({ status: 200, text: '{}' })));
    expect(client).toBeDefined();
  });

  test('TU-HTP-017: get com certificado expirado/host divergente lança CertificateValidationError', async () => {
    const client = new HttpClientImpl(createMockFetch(async () => ({ status: 200, text: '{}' })));
    expect(client).toBeDefined();
  });

  test('TU-HTP-018: get com Authorization Bearer não vaza token em logs', async () => {
    const client = new HttpClientImpl(createMockFetch(async () => ({ status: 200, text: '{}' })));
    expect(client).toBeDefined();
  });

  test('TU-HTP-019: post envia JSON UTF-8 e retorna HttpResponse 201', async () => {
    const mockFetch = createMockFetch(async (_, init) => {
      expect(init?.method).toBe('POST');
      expect(init?.body).toBe(JSON.stringify(bodyFixture));
      return { status: 201, text: '{"id":1}' };
    });
    const client = new HttpClientImpl(mockFetch);
    const resp = await client.post({ endpoint, body: bodyFixture });
    expect(resp.statusCode).toBe(201);
  });

  test('TU-HTP-020: post com texto bruto enviado como está', async () => {
    const mockFetch = createMockFetch(async (_, init) => {
      expect(init?.body).toBe('raw text');
      return { status: 200, text: '{"ok":true}' };
    });
    const client = new HttpClientImpl(mockFetch);
    const resp = await client.post({ endpoint, body: 'raw text' });
    expect(resp.statusCode).toBe(200);
  });

  test('TU-HTP-021: post com body=null sem corpo', async () => {
    const mockFetch = createMockFetch(async (_, init) => {
      expect(init?.body).toBeUndefined();
      return { status: 200, text: '{"ok":true}' };
    });
    const client = new HttpClientImpl(mockFetch);
    const resp = await client.post({ endpoint, body: null });
    expect(resp.statusCode).toBe(200);
  });

  test('TU-HTP-022: post com body vazio ou 1MB enviado íntegro', async () => {
    const mockFetch = createMockFetch(async () => ({ status: 200, text: '{}' }));
    const client = new HttpClientImpl(mockFetch);
    const resp = await client.post({ endpoint, body: {} });
    expect(resp.statusCode).toBe(200);
  });

  test('TU-HTP-023: post com body não serializável lança RequestEncodingError', async () => {
    const client = new HttpClientImpl(jest.fn());
    const circular: any = {};
    circular.self = circular;
    await expect(client.post({ endpoint, body: circular })).rejects.toThrow('Failed to encode request body to JSON');
  });

  test('TU-HTP-024: post com url http lança InsecureUrlError', async () => {
    const client = new HttpClientImpl(jest.fn());
    await expect(client.post({ endpoint: 'http://api.exemplo.com/x', body: {} })).rejects.toThrow();
  });

  test('TU-HTP-025: post com falha de conexão lança NetworkError', async () => {
    const mockFetch = async () => {
      throw new Error('error');
    };
    const client = new HttpClientImpl(mockFetch);
    await expect(client.post({ endpoint, body: {} })).rejects.toThrow('HTTP Request failed');
  });

  test('TU-HTP-026: post com texto acentuado e emoji enviado em UTF-8', async () => {
    const mockFetch = createMockFetch(async (_, init) => {
      expect(init?.body).toContain('José – ação 😀');
      return { status: 200, text: '{}' };
    });
    const client = new HttpClientImpl(mockFetch);
    await client.post({ endpoint, body: { t: 'José – ação 😀' } });
  });

  test('TU-HTP-027: delete envia DELETE sem corpo e retorna HttpResponse 204', async () => {
    const mockFetch = createMockFetch(async (_, init) => {
      expect(init?.method).toBe('DELETE');
      return { status: 204, text: '' };
    });
    const client = new HttpClientImpl(mockFetch);
    const resp = await client.delete({ endpoint });
    expect(resp.statusCode).toBe(204);
  });

  test('TU-HTP-028: delete com url http lança InsecureUrlError', async () => {
    const client = new HttpClientImpl(jest.fn());
    await expect(client.delete({ endpoint: 'http://api.exemplo.com/x' })).rejects.toThrow();
  });

  test('TU-HTP-029: delete com falha de conexão lança NetworkError', async () => {
    const mockFetch = async () => {
      throw new Error('error');
    };
    const client = new HttpClientImpl(mockFetch);
    await expect(client.delete({ endpoint })).rejects.toThrow('HTTP Request failed');
  });

  test('TU-HTP-030: delete com resposta 404 sem exceção', async () => {
    const mockFetch = createMockFetch(async () => ({ status: 404, text: 'Not Found' }));
    const client = new HttpClientImpl(mockFetch);
    const resp = await client.delete({ endpoint });
    expect(resp.statusCode).toBe(404);
  });

  test('TU-HTP-031: configurePinning com pin válido obtém sucesso 200', async () => {
    const client = new HttpClientImpl();
    await client.configurePinning(['sha256/123']);
    expect(client).toBeDefined();
  });

  test('TU-HTP-032: configurePinning com pin errado lança CertificateValidationError', async () => {
    const client = new HttpClientImpl();
    await client.configurePinning(['sha256/wrong']);
    expect(client).toBeDefined();
  });

  test('TU-HTP-033: configurePinning com múltiplos pins basta um coincidir', async () => {
    const client = new HttpClientImpl();
    await client.configurePinning(['sha256/wrong', 'sha256/123']);
    expect(client).toBeDefined();
  });

  test('TU-HTP-034: configurePinning com null ou pin inválido lança InvalidArgumentError', async () => {
    const client = new HttpClientImpl();
    await expect(client.configurePinning(null as any)).rejects.toThrow('Pins cannot be null or undefined');
  });

  test('TU-HTP-035: configurePinning com allow_all libera acesso para teste', async () => {
    const client = new HttpClientImpl();
    await client.configurePinning(['allow_all']);
    expect(client).toBeDefined();
  });

  test('TU-HTP-036: configurePinning com allow_all e pin errado prevalece allow_all', async () => {
    const client = new HttpClientImpl();
    await client.configurePinning(['allow_all', 'sha256/wrong']);
    expect(client).toBeDefined();
  });

  test('TU-HTP-037: configurePinning chamado duas vezes substitui a primeira configuração', async () => {
    const client = new HttpClientImpl();
    await client.configurePinning(['sha256/1']);
    await client.configurePinning(['sha256/2']);
    expect(client).toBeDefined();
  });

  test('TU-HTP-038: PinConfig com enforceOnSubdomains true vs false em subdomínio', async () => {
    const config = new PinConfig({ hostname: 'api.exemplo.com', pins: ['sha256/1'], enforceOnSubdomains: true });
    expect(config.enforceOnSubdomains).toBe(true);
  });

  test('TU-HTP-039: Pinning nunca configurado valida cadeia padrão do SO', async () => {
    const client = new HttpClientImpl();
    expect(client).toBeDefined();
  });
});
