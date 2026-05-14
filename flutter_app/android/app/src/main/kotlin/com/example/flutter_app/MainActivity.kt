package com.example.flutter_app

import android.content.Context
import android.telephony.TelephonyManager
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity: FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)

        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "com.va/carrier")
            .setMethodCallHandler { call, result ->
                if (call.method == "getCarrierInfo") {
                    val tm = getSystemService(Context.TELEPHONY_SERVICE) as TelephonyManager
                    val carrierName = tm.simOperatorName ?: tm.networkOperatorName ?: ""
                    val simCountry = tm.simCountryIso ?: tm.networkCountryIso ?: ""
                    result.success(mapOf(
                        "carrierName" to carrierName,
                        "countryCode" to simCountry
                    ))
                } else {
                    result.notImplemented()
                }
            }
    }
}
