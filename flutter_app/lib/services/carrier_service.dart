import 'dart:io';
import 'package:flutter/services.dart';

class CarrierInfo {
  final String carrierName;
  final String countryCode;
  final String activateCode;
  final String deactivateCode;

  CarrierInfo({
    required this.carrierName,
    required this.countryCode,
    required this.activateCode,
    required this.deactivateCode,
  });
}

class CarrierService {
  static const _channel = MethodChannel('com.va/carrier');

  static String? _cachedCarrierName;
  static String? _cachedCountryCode;

  static Future<Map<String, String>?> _fetchCarrierInfo() async {
    if (!Platform.isAndroid) return null;

    try {
      final result = await _channel.invokeMethod('getCarrierInfo')
          as Map<dynamic, dynamic>?;

      if (result != null) {
        _cachedCarrierName = result['carrierName']?.toString() ?? '';
        _cachedCountryCode = result['countryCode']?.toString() ?? '';
        return {
          'carrierName': _cachedCarrierName!,
          'countryCode': _cachedCountryCode!,
        };
      }
    } catch (e) {
      // ignore
    }
    return null;
  }

  static Future<CarrierInfo> detectCarrier() async {
    await _fetchCarrierInfo();
    final name = (_cachedCarrierName ?? '').toLowerCase().trim();
    final country = (_cachedCountryCode ?? '').toLowerCase().trim();

    // US CDMA carriers (use *72/*73 pattern)
    const cdmaCarriers = ['verizon', 'sprint', 'us cellular'];

    for (final cdma in cdmaCarriers) {
      if (name.contains(cdma)) {
        return CarrierInfo(
          carrierName: _cachedCarrierName ?? 'Unknown',
          countryCode: _cachedCountryCode ?? '',
          activateCode: '*72X',
          deactivateCode: '*73',
        );
      }
    }

    // GSM standard (works for 90% carriers worldwide)
    return CarrierInfo(
      carrierName: _cachedCarrierName ?? 'Unknown',
      countryCode: _cachedCountryCode ?? '',
      activateCode: '*21*X#',
      deactivateCode: '##21#',
    );
  }

  static String activateCode = '*21*X#';
  static String deactivateCode = '##21#';
}
