package com.securehttpcache

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import java.security.KeyStore
import javax.crypto.KeyGenerator

class SecureHttpCacheModule(private val reactContext: ReactApplicationContext) :
  NativeSecureHttpCacheSpec(reactContext) {

  private val keyStore: KeyStore by lazy {
    KeyStore.getInstance("AndroidKeyStore").apply {
      load(null)
    }
  }

  private val prefs by lazy {
    reactContext.getSharedPreferences("secure_http_cache_credentials", Context.MODE_PRIVATE)
  }

  override fun generateKey(alias: String, promise: Promise) {
    try {
      if (alias.isEmpty()) {
        val result = Arguments.createMap()
        result.putString("alias", "")
        promise.resolve(result)
        return
      }

      if (!keyStore.containsAlias(alias)) {
        val keyGenerator = KeyGenerator.getInstance(
          KeyProperties.KEY_ALGORITHM_AES,
          "AndroidKeyStore"
        )
        val spec = KeyGenParameterSpec.Builder(
          alias,
          KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
          .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
          .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
          .setKeySize(256)
          .build()

        keyGenerator.init(spec)
        keyGenerator.generateKey()
      }

      val result = Arguments.createMap()
      result.putString("alias", alias)
      promise.resolve(result)
    } catch (e: Exception) {
      promise.reject("SecureStorageError", e.message, e)
    }
  }

  override fun getKey(alias: String, promise: Promise) {
    try {
      if (alias.isEmpty()) {
        promise.resolve(null)
        return
      }

      if (keyStore.containsAlias(alias)) {
        val result = Arguments.createMap()
        result.putString("alias", alias)
        promise.resolve(result)
      } else {
        promise.resolve(null)
      }
    } catch (e: Exception) {
      promise.reject("SecureStorageError", e.message, e)
    }
  }

  override fun saveCredential(alias: String, value: String, promise: Promise) {
    try {
      prefs.edit().putString(alias, value).apply()
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("SecureStorageError", e.message, e)
    }
  }

  override fun getCredential(alias: String, promise: Promise) {
    try {
      if (alias.isEmpty() || !prefs.contains(alias)) {
        promise.resolve(null)
      } else {
        val valStr = prefs.getString(alias, null)
        promise.resolve(valStr)
      }
    } catch (e: Exception) {
      promise.reject("SecureStorageError", e.message, e)
    }
  }

  companion object {
    const val NAME = NativeSecureHttpCacheSpec.NAME
  }
}
