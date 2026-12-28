const fs = require('fs')
const path = require('path')
const {
  AndroidConfig,
  withDangerousMod,
  withMainApplication,
} = require('@expo/config-plugins')

function buildModuleKotlin(androidPackage) {
  return `package ${androidPackage}.datetimepicker

import android.app.DatePickerDialog
import android.app.TimePickerDialog
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil

class NativeDateTimePickerModule(
  reactContext: ReactApplicationContext
) : ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "NativeDateTimePickerModule"

  @ReactMethod
  fun pickDate(year: Int, monthZeroBased: Int, dayOfMonth: Int, promise: Promise) {
    UiThreadUtil.runOnUiThread {
      val activity = reactApplicationContext.currentActivity
      if (activity == null || activity.isFinishing) {
        promise.reject("NO_ACTIVITY", "Current activity is unavailable")
        return@runOnUiThread
      }
      var settled = false
      val dialog = DatePickerDialog(
        activity,
        { _, selectedYear, selectedMonth, selectedDay ->
          if (!settled) {
            settled = true
            val result = Arguments.createMap().apply {
              putString("action", "set")
              putInt("year", selectedYear)
              putInt("month", selectedMonth)
              putInt("day", selectedDay)
            }
            promise.resolve(result)
          }
        },
        year,
        monthZeroBased,
        dayOfMonth
      )
      dialog.setOnCancelListener {
        if (!settled) {
          settled = true
          val result = Arguments.createMap().apply { putString("action", "dismissed") }
          promise.resolve(result)
        }
      }
      dialog.setOnDismissListener {
        if (!settled) {
          settled = true
          val result = Arguments.createMap().apply { putString("action", "dismissed") }
          promise.resolve(result)
        }
      }
      dialog.show()
    }
  }

  @ReactMethod
  fun pickTime(hour: Int, minute: Int, is24Hour: Boolean, promise: Promise) {
    UiThreadUtil.runOnUiThread {
      val activity = reactApplicationContext.currentActivity
      if (activity == null || activity.isFinishing) {
        promise.reject("NO_ACTIVITY", "Current activity is unavailable")
        return@runOnUiThread
      }
      var settled = false
      val dialog = TimePickerDialog(
        activity,
        { _, selectedHour, selectedMinute ->
          if (!settled) {
            settled = true
            val result = Arguments.createMap().apply {
              putString("action", "set")
              putInt("hour", selectedHour)
              putInt("minute", selectedMinute)
            }
            promise.resolve(result)
          }
        },
        hour,
        minute,
        is24Hour
      )
      dialog.setOnCancelListener {
        if (!settled) {
          settled = true
          val result = Arguments.createMap().apply { putString("action", "dismissed") }
          promise.resolve(result)
        }
      }
      dialog.setOnDismissListener {
        if (!settled) {
          settled = true
          val result = Arguments.createMap().apply { putString("action", "dismissed") }
          promise.resolve(result)
        }
      }
      dialog.show()
    }
  }
}
`
}

function buildPackageKotlin(androidPackage) {
  return `package ${androidPackage}.datetimepicker

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class NativeDateTimePickerPackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(NativeDateTimePickerModule(reactContext))

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
    emptyList()
}
`
}

function withNativeDateTimePickerKotlinSources(config) {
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
        'datetimepicker',
      )
      fs.mkdirSync(targetDir, { recursive: true })
      fs.writeFileSync(
        path.join(targetDir, 'NativeDateTimePickerModule.kt'),
        buildModuleKotlin(androidPackage),
        'utf8',
      )
      fs.writeFileSync(
        path.join(targetDir, 'NativeDateTimePickerPackage.kt'),
        buildPackageKotlin(androidPackage),
        'utf8',
      )
      return mod
    },
  ])
}

function withNativeDateTimePickerMainApplication(config) {
  return withMainApplication(config, (mod) => {
    const androidPackage =
      (mod.android && mod.android.package) ||
      AndroidConfig.Package.getPackage(mod) ||
      'vn.sotien.app'
    let contents = mod.modResults.contents

    if (mod.modResults.language === 'kt') {
      const importLine = `import ${androidPackage}.datetimepicker.NativeDateTimePickerPackage`
      if (!contents.includes(importLine)) {
        contents = contents.replace(
          /^(package\s+[^\n]+\n)/m,
          `$1\n${importLine}\n`,
        )
      }
      if (!contents.includes('NativeDateTimePickerPackage()')) {
        if (contents.includes('PackageList(this).packages.apply {')) {
          contents = contents.replace(
            'PackageList(this).packages.apply {',
            'PackageList(this).packages.apply {\n              add(NativeDateTimePickerPackage())',
          )
        } else if (contents.includes('PackageList(this).packages')) {
          contents = contents.replace(
            'PackageList(this).packages',
            'PackageList(this).packages.apply { add(NativeDateTimePickerPackage()) }',
          )
        }
      }
    } else {
      const importLine = `import ${androidPackage}.datetimepicker.NativeDateTimePickerPackage;`
      if (!contents.includes(importLine)) {
        contents = contents.replace(
          /^(package\s+[^\n]+;\n)/m,
          `$1\n${importLine}\n`,
        )
      }
      if (!contents.includes('new NativeDateTimePickerPackage()')) {
        contents = contents.replace(
          'return packages;',
          'packages.add(new NativeDateTimePickerPackage());\n      return packages;',
        )
      }
    }

    mod.modResults.contents = contents
    return mod
  })
}

function withNativeDateTimePicker(config) {
  config = withNativeDateTimePickerKotlinSources(config)
  config = withNativeDateTimePickerMainApplication(config)
  return config
}

module.exports = withNativeDateTimePicker
