const fs = require('fs')
const path = require('path')
const {
  AndroidConfig,
  withAndroidManifest,
  withDangerousMod,
  withMainApplication,
} = require('@expo/config-plugins')

const SUPPORTED_BANK_PACKAGES = [
  'com.vnpay.bidv',
  'com.vietinbank.ipay',
  'vn.com.techcombank.bb.app',
  'com.mservice.momotransfer',
]

const SERVICE_CLASS_NAME = '.banknotifications.BankNotificationListenerService'

function buildListenerServiceKotlin(androidPackage) {
  const packagesLiteral = SUPPORTED_BANK_PACKAGES.map((pkg) => `      "${pkg}"`).join(',\n')
  return `package ${androidPackage}.banknotifications

import android.app.Notification
import android.content.Context
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONArray
import org.json.JSONObject

class BankNotificationListenerService : NotificationListenerService() {
  override fun onNotificationPosted(sbn: StatusBarNotification?) {
    if (sbn == null) return
    val pkg = sbn.packageName ?: return
    if (!SUPPORTED_PACKAGES.contains(pkg)) return

    val extras = sbn.notification?.extras ?: return
    val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim() ?: ""
    val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim() ?: ""
    val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()?.trim() ?: ""
    if (title.isEmpty() && text.isEmpty() && bigText.isEmpty()) return

    val postTime = sbn.postTime
    val notificationId = sbn.key ?: sbn.id.toString()

    val payload = JSONObject().apply {
      put("packageName", pkg)
      put("title", title)
      put("text", text)
      put("bigText", bigText)
      put("postTime", postTime)
      put("notificationId", notificationId)
    }

    enqueueNotification(applicationContext, payload)
    BankNotificationModule.emitNotification(
      packageName = pkg,
      title = title,
      text = text,
      bigText = bigText,
      postTime = postTime.toDouble(),
      notificationId = notificationId
    )
  }

  companion object {
    const val PREFS_NAME = "so_tien_bank_notifications"
    const val QUEUE_KEY = "pending_queue"
    private const val MAX_QUEUE_SIZE = 100

    val SUPPORTED_PACKAGES: Set<String> = setOf(
${packagesLiteral}
    )

    @Synchronized
    fun enqueueNotification(context: Context, entry: JSONObject) {
      val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      val raw = prefs.getString(QUEUE_KEY, "[]") ?: "[]"
      val queue = try {
        JSONArray(raw)
      } catch (_: Exception) {
        JSONArray()
      }
      queue.put(entry)

      val trimmed = JSONArray()
      val start = if (queue.length() > MAX_QUEUE_SIZE) queue.length() - MAX_QUEUE_SIZE else 0
      for (i in start until queue.length()) {
        trimmed.put(queue.get(i))
      }
      prefs.edit().putString(QUEUE_KEY, trimmed.toString()).apply()
    }

    @Synchronized
    fun drainNotifications(context: Context): JSONArray {
      val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      val raw = prefs.getString(QUEUE_KEY, "[]") ?: "[]"
      prefs.edit().putString(QUEUE_KEY, "[]").apply()
      return try {
        JSONArray(raw)
      } catch (_: Exception) {
        JSONArray()
      }
    }
  }
}
`
}

function buildModuleKotlin(androidPackage) {
  return `package ${androidPackage}.banknotifications

import android.content.ComponentName
import android.content.Intent
import android.provider.Settings
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule

class BankNotificationModule(
  private val reactContext: ReactApplicationContext
) : ReactContextBaseJavaModule(reactContext) {

  init {
    activeContext = reactContext
  }

  override fun getName(): String = "BankNotificationModule"

  override fun invalidate() {
    if (activeContext === reactContext) {
      activeContext = null
    }
    super.invalidate()
  }

  @ReactMethod
  fun isPermissionGranted(promise: Promise) {
    try {
      val enabled = Settings.Secure.getString(
        reactContext.contentResolver,
        "enabled_notification_listeners"
      ) ?: ""
      val component = ComponentName(
        reactContext,
        BankNotificationListenerService::class.java
      ).flattenToString()
      val granted = enabled.contains(component) || enabled.contains(reactContext.packageName)
      promise.resolve(granted)
    } catch (e: Exception) {
      promise.reject("PERMISSION_CHECK_FAILED", e)
    }
  }

  @ReactMethod
  fun openNotificationAccessSettings(promise: Promise) {
    try {
      val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      reactContext.startActivity(intent)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("OPEN_SETTINGS_FAILED", e)
    }
  }

  @ReactMethod
  fun drainPendingNotifications(promise: Promise) {
    try {
      val items = BankNotificationListenerService.drainNotifications(reactContext.applicationContext)
      val result = Arguments.createArray()
      for (i in 0 until items.length()) {
        val obj = items.optJSONObject(i) ?: continue
        val map = Arguments.createMap().apply {
          putString("packageName", obj.optString("packageName", ""))
          putString("title", obj.optString("title", ""))
          putString("text", obj.optString("text", ""))
          putString("bigText", obj.optString("bigText", ""))
          putDouble("postTime", obj.optDouble("postTime", 0.0))
          putString("notificationId", obj.optString("notificationId", ""))
        }
        result.pushMap(map)
      }
      promise.resolve(result)
    } catch (e: Exception) {
      promise.reject("DRAIN_FAILED", e)
    }
  }

  @ReactMethod
  fun addListener(eventName: String) {
  }

  @ReactMethod
  fun removeListeners(count: Int) {
  }

  companion object {
    private const val EVENT_NAME = "BankNotificationReceived"

    @Volatile
    private var activeContext: ReactApplicationContext? = null

    fun emitNotification(
      packageName: String,
      title: String,
      text: String,
      bigText: String,
      postTime: Double,
      notificationId: String
    ) {
      val ctx = activeContext ?: return
      if (!ctx.hasActiveReactInstance()) return
      val map = Arguments.createMap().apply {
        putString("packageName", packageName)
        putString("title", title)
        putString("text", text)
        putString("bigText", bigText)
        putDouble("postTime", postTime)
        putString("notificationId", notificationId)
      }
      ctx
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit(EVENT_NAME, map)
    }
  }
}
`
}

function buildPackageKotlin(androidPackage) {
  return `package ${androidPackage}.banknotifications

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class BankNotificationPackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> {
    return listOf(BankNotificationModule(reactContext))
  }

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> {
    return emptyList()
  }
}
`
}

function withBankNotificationManifest(config) {
  return withAndroidManifest(config, (mod) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults)
    const services = application.service || []
    const alreadyAdded = services.some(
      (service) => service.$ && service.$['android:name'] === SERVICE_CLASS_NAME,
    )
    if (!alreadyAdded) {
      services.push({
        $: {
          'android:name': SERVICE_CLASS_NAME,
          'android:label': '@string/app_name',
          'android:exported': 'true',
          'android:permission': 'android.permission.BIND_NOTIFICATION_LISTENER_SERVICE',
        },
        'intent-filter': [
          {
            action: [
              {
                $: {
                  'android:name': 'android.service.notification.NotificationListenerService',
                },
              },
            ],
          },
        ],
      })
      application.service = services
    }
    return mod
  })
}

function withBankNotificationKotlinSources(config) {
  return withDangerousMod(config, [
    'android',
    async (mod) => {
      const androidPackage =
        (mod.android && mod.android.package) ||
        AndroidConfig.Package.getPackage(mod) ||
        'vn.sotien.app'
      const packagePath = androidPackage.split('.').join(path.sep)
      const targetDir = path.join(
        mod.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'java',
        packagePath,
        'banknotifications',
      )
      fs.mkdirSync(targetDir, { recursive: true })
      fs.writeFileSync(
        path.join(targetDir, 'BankNotificationListenerService.kt'),
        buildListenerServiceKotlin(androidPackage),
        'utf8',
      )
      fs.writeFileSync(
        path.join(targetDir, 'BankNotificationModule.kt'),
        buildModuleKotlin(androidPackage),
        'utf8',
      )
      fs.writeFileSync(
        path.join(targetDir, 'BankNotificationPackage.kt'),
        buildPackageKotlin(androidPackage),
        'utf8',
      )
      return mod
    },
  ])
}

function withBankNotificationMainApplication(config) {
  return withMainApplication(config, (mod) => {
    const androidPackage =
      (mod.android && mod.android.package) ||
      AndroidConfig.Package.getPackage(mod) ||
      'vn.sotien.app'
    let contents = mod.modResults.contents

    if (mod.modResults.language === 'kt') {
      const importLine = `import ${androidPackage}.banknotifications.BankNotificationPackage`
      if (!contents.includes(importLine)) {
        contents = contents.replace(
          /^(package\s+[^\n]+\n)/m,
          `$1\n${importLine}\n`,
        )
      }
      if (!contents.includes('BankNotificationPackage()')) {
        if (contents.includes('PackageList(this).packages.apply {')) {
          contents = contents.replace(
            'PackageList(this).packages.apply {',
            'PackageList(this).packages.apply {\n              add(BankNotificationPackage())',
          )
        } else if (contents.includes('PackageList(this).packages')) {
          contents = contents.replace(
            'PackageList(this).packages',
            'PackageList(this).packages.apply { add(BankNotificationPackage()) }',
          )
        }
      }
    } else {
      const importLine = `import ${androidPackage}.banknotifications.BankNotificationPackage;`
      if (!contents.includes(importLine)) {
        contents = contents.replace(
          /^(package\s+[^\n]+;\n)/m,
          `$1\n${importLine}\n`,
        )
      }
      if (!contents.includes('new BankNotificationPackage()')) {
        contents = contents.replace(
          'return packages;',
          'packages.add(new BankNotificationPackage());\n      return packages;',
        )
      }
    }

    mod.modResults.contents = contents
    return mod
  })
}

function withBankNotificationListener(config) {
  config = withBankNotificationManifest(config)
  config = withBankNotificationKotlinSources(config)
  config = withBankNotificationMainApplication(config)
  return config
}

module.exports = withBankNotificationListener
