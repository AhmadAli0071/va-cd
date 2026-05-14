import 'dart:io';
import 'package:flutter_phone_direct_caller/flutter_phone_direct_caller.dart';
import 'package:url_launcher/url_launcher.dart';
import 'carrier_service.dart';

class ForwardingService {
  static Future<bool> androidAutoDial(String twilioNumber) async {
    try {
      final carrier = await CarrierService.detectCarrier();
      final code = carrier.activateCode.replaceAll(
        'X',
        twilioNumber.replaceAll(RegExp(r'[+\s\-()]'), ''),
      );
      await FlutterPhoneDirectCaller.callNumber(code);
      return true;
    } catch (e) {
      return false;
    }
  }

  static Future<bool> androidAutoDialDeactivate() async {
    try {
      final carrier = await CarrierService.detectCarrier();
      await FlutterPhoneDirectCaller.callNumber(carrier.deactivateCode);
      return true;
    } catch (e) {
      return false;
    }
  }

  static Future<bool> iosDialerOpen(String twilioNumber) async {
    try {
      final clean = twilioNumber.replaceAll(RegExp(r'[+\s\-()]'), '');
      final uri = Uri.parse('tel:*21*$clean%23');
      return await launchUrl(uri);
    } catch (e) {
      return false;
    }
  }

  static Future<bool> iosDialerDeactivate() async {
    try {
      final uri = Uri.parse('tel:%23%2321%23');
      return await launchUrl(uri);
    } catch (e) {
      return false;
    }
  }
}
