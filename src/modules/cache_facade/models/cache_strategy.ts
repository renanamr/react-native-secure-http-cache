/**
 * Defines the strategies used to determine how HTTP requests interact
 * with the local cache, controlling when cached data is retrieved,
 * when network requests are performed, and whether responses are stored.
 */
export enum CacheStrategy {
  /**
   * Checks the cache first and returns the cached response if available
   * and its TTL has not expired.
   */
  cacheFirst = 'cacheFirst',

  /**
   * Always performs a network request and falls back to the cached
   * response if the request fails.
   */
  networkFirstFallbackCache = 'networkFirstFallbackCache',

  /**
   * Always performs a network request without storing the response
   * in the local cache.
   */
  networkOnly = 'networkOnly',

  /**
   * Retrieves data exclusively from the local cache without
   * performing a network request.
   */
  cacheOnly = 'cacheOnly',
}
