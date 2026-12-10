/**
 * Defines the strategies used to determine cache policy values,
 * specifying whether they are obtained from HTTP response headers,
 * the default configuration, or local endpoint parameters.
 */
export enum CachePolicyStrategy {
  /**
   * Prioritizes values from HTTP response headers and falls back
   * to the default configuration when they are unavailable.
   * Endpoint-specific parameters can override both sources.
   *
   * HTTP cache directives that prohibit storage are overridden
   * when the effective maximum storage duration is greater than zero.
   */
  httpHeadersFirst = 'httpHeadersFirst',

  /**
   * Uses only values provided by HTTP response headers.
   * If the response headers indicate that the response must not
   * be stored (e.g., Cache-Control: no-store), the response
   * will not be cached, regardless of local configuration.
   */
  httpHeadersOnly = 'httpHeadersOnly',

  /**
   * Uses values from the default configuration, allowing them
   * to be overridden by endpoint-specific parameters.
   */
  configuration = 'configuration',
}
