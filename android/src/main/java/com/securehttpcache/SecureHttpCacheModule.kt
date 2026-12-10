package com.securehttpcache

import com.facebook.react.bridge.ReactApplicationContext

class SecureHttpCacheModule(reactContext: ReactApplicationContext) :
  NativeSecureHttpCacheSpec(reactContext) {

  override fun multiply(a: Double, b: Double): Double {
    return a * b
  }

  companion object {
    const val NAME = NativeSecureHttpCacheSpec.NAME
  }
}
