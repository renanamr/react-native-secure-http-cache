#import "SecureHttpCache.h"
#import <Security/Security.h>

@implementation SecureHttpCache

- (void)generateKey:(NSString *)alias
            resolve:(RCTPromiseResolveBlock)resolve
             reject:(RCTPromiseRejectBlock)reject
{
  if (!alias || alias.length == 0) {
    resolve(@{@"alias": @""});
    return;
  }

  NSDictionary *query = @{
    (__bridge id)kSecClass: (__bridge id)kSecClassGenericPassword,
    (__bridge id)kSecAttrAccount: alias,
    (__bridge id)kSecAttrService: @"com.securehttpcache.keys",
    (__bridge id)kSecReturnData: @NO,
  };

  OSStatus status = SecItemCopyMatching((__bridge CFDictionaryRef)query, NULL);
  if (status == errSecItemNotFound) {
    NSData *dummyKey = [alias dataUsingEncoding:NSUTF8StringEncoding];
    NSDictionary *addQuery = @{
      (__bridge id)kSecClass: (__bridge id)kSecClassGenericPassword,
      (__bridge id)kSecAttrAccount: alias,
      (__bridge id)kSecAttrService: @"com.securehttpcache.keys",
      (__bridge id)kSecValueData: dummyKey,
      (__bridge id)kSecAttrAccessible: (__bridge id)kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
    };
    SecItemAdd((__bridge CFDictionaryRef)addQuery, NULL);
  }

  resolve(@{@"alias": alias});
}

- (void)getKey:(NSString *)alias
       resolve:(RCTPromiseResolveBlock)resolve
        reject:(RCTPromiseRejectBlock)reject
{
  if (!alias || alias.length == 0) {
    resolve(nil);
    return;
  }

  NSDictionary *query = @{
    (__bridge id)kSecClass: (__bridge id)kSecClassGenericPassword,
    (__bridge id)kSecAttrAccount: alias,
    (__bridge id)kSecAttrService: @"com.securehttpcache.keys",
    (__bridge id)kSecReturnData: @NO,
  };

  OSStatus status = SecItemCopyMatching((__bridge CFDictionaryRef)query, NULL);
  if (status == errSecSuccess) {
    resolve(@{@"alias": alias});
  } else {
    resolve(nil);
  }
}

- (void)saveCredential:(NSString *)alias
                 value:(NSString *)value
               resolve:(RCTPromiseResolveBlock)resolve
                reject:(RCTPromiseRejectBlock)reject
{
  if (!alias) {
    resolve(@NO);
    return;
  }

  NSData *valueData = [value dataUsingEncoding:NSUTF8StringEncoding];
  NSDictionary *query = @{
    (__bridge id)kSecClass: (__bridge id)kSecClassGenericPassword,
    (__bridge id)kSecAttrAccount: alias,
    (__bridge id)kSecAttrService: @"com.securehttpcache.credentials",
  };

  SecItemDelete((__bridge CFDictionaryRef)query);

  NSDictionary *addQuery = @{
    (__bridge id)kSecClass: (__bridge id)kSecClassGenericPassword,
    (__bridge id)kSecAttrAccount: alias,
    (__bridge id)kSecAttrService: @"com.securehttpcache.credentials",
    (__bridge id)kSecValueData: valueData,
    (__bridge id)kSecAttrAccessible: (__bridge id)kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
  };

  OSStatus status = SecItemAdd((__bridge CFDictionaryRef)addQuery, NULL);
  if (status == errSecSuccess) {
    resolve(@YES);
  } else {
    reject(@"SecureStorageError", @"Failed to save credential in iOS Keychain", nil);
  }
}

- (void)getCredential:(NSString *)alias
              resolve:(RCTPromiseResolveBlock)resolve
               reject:(RCTPromiseRejectBlock)reject
{
  if (!alias || alias.length == 0) {
    resolve(nil);
    return;
  }

  NSDictionary *query = @{
    (__bridge id)kSecClass: (__bridge id)kSecClassGenericPassword,
    (__bridge id)kSecAttrAccount: alias,
    (__bridge id)kSecAttrService: @"com.securehttpcache.credentials",
    (__bridge id)kSecReturnData: @YES,
    (__bridge id)kSecMatchLimit: (__bridge id)kSecMatchLimitOne,
  };

  CFTypeRef dataTypeRef = NULL;
  OSStatus status = SecItemCopyMatching((__bridge CFDictionaryRef)query, &dataTypeRef);

  if (status == errSecSuccess) {
    NSData *resultData = (__bridge_transfer NSData *)dataTypeRef;
    NSString *resultStr = [[NSString alloc] initWithData:resultData encoding:NSUTF8StringEncoding];
    resolve(resultStr);
  } else {
    resolve(nil);
  }
}

- (void)isDeviceCompromised:(RCTPromiseResolveBlock)resolve
                     reject:(RCTPromiseRejectBlock)reject
{
  NSArray *jailbreakPaths = @[
    @"/Applications/Cydia.app",
    @"/Library/MobileSubstrate/MobileSubstrate.dylib",
    @"/bin/bash",
    @"/usr/sbin/sshd",
    @"/etc/apt",
    @"/private/var/lib/apt",
    @"/Applications/Sileo.app"
  ];

  NSFileManager *fileManager = [NSFileManager defaultManager];
  for (NSString *path in jailbreakPaths) {
    if ([fileManager fileExistsAtPath:path]) {
      resolve(@YES);
      return;
    }
  }

  resolve(@NO);
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeSecureHttpCacheSpecJSI>(params);
}

+ (NSString *)moduleName
{
  return @"SecureHttpCache";
}

@end
