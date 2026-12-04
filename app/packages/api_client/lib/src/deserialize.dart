import 'package:api_client/src/model/admin_user.dart';
import 'package:api_client/src/model/admin_user_list.dart';
import 'package:api_client/src/model/broadcast.dart';
import 'package:api_client/src/model/broadcast_replay.dart';
import 'package:api_client/src/model/change_password_request.dart';
import 'package:api_client/src/model/chat_ban.dart';
import 'package:api_client/src/model/chat_ban_list.dart';
import 'package:api_client/src/model/chat_token.dart';
import 'package:api_client/src/model/creator_channel.dart';
import 'package:api_client/src/model/delete_account_request.dart';
import 'package:api_client/src/model/features.dart';
import 'package:api_client/src/model/field_error.dart';
import 'package:api_client/src/model/heartbeat_request.dart';
import 'package:api_client/src/model/login_request.dart';
import 'package:api_client/src/model/login_response.dart';
import 'package:api_client/src/model/me.dart';
import 'package:api_client/src/model/password_reset_confirm_request.dart';
import 'package:api_client/src/model/password_reset_request.dart';
import 'package:api_client/src/model/problem.dart';
import 'package:api_client/src/model/public_channel.dart';
import 'package:api_client/src/model/public_channel_list.dart';
import 'package:api_client/src/model/replay.dart';
import 'package:api_client/src/model/replay_list.dart';
import 'package:api_client/src/model/signup_request.dart';
import 'package:api_client/src/model/stream_key.dart';
import 'package:api_client/src/model/token_request.dart';
import 'package:api_client/src/model/update_channel_request.dart';
import 'package:api_client/src/model/update_me_request.dart';

final _regList = RegExp(r'^List<(.*)>$');
final _regSet = RegExp(r'^Set<(.*)>$');
final _regMap = RegExp(r'^Map<String,(.*)>$');

  ReturnType deserialize<ReturnType, BaseType>(dynamic value, String targetType, {bool growable= true}) {
      switch (targetType) {
        case 'String':
          return '$value' as ReturnType;
        case 'int':
          return (value is int ? value : int.parse('$value')) as ReturnType;
        case 'bool':
          if (value is bool) {
            return value as ReturnType;
          }
          final valueString = '$value'.toLowerCase();
          return (valueString == 'true' || valueString == '1') as ReturnType;
        case 'double':
          return (value is double ? value : double.parse('$value')) as ReturnType;
        case 'AdminUser':
          return AdminUser.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'AdminUserList':
          return AdminUserList.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'Broadcast':
          return Broadcast.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'BroadcastReplay':
          return BroadcastReplay.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'BroadcastState':
          
          
        case 'ChangePasswordRequest':
          return ChangePasswordRequest.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'ChatBan':
          return ChatBan.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'ChatBanList':
          return ChatBanList.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'ChatToken':
          return ChatToken.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'CreatorChannel':
          return CreatorChannel.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'CreatorChannelStatus':
          
          
        case 'DeleteAccountRequest':
          return DeleteAccountRequest.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'Features':
          return Features.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'FieldError':
          return FieldError.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'HeartbeatRequest':
          return HeartbeatRequest.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'LoginRequest':
          return LoginRequest.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'LoginResponse':
          return LoginResponse.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'Me':
          return Me.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'PasswordResetConfirmRequest':
          return PasswordResetConfirmRequest.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'PasswordResetRequest':
          return PasswordResetRequest.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'Problem':
          return Problem.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'PublicChannel':
          return PublicChannel.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'PublicChannelList':
          return PublicChannelList.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'PublicChannelStatus':
          
          
        case 'QualityMode':
          
          
        case 'Replay':
          return Replay.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'ReplayList':
          return ReplayList.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'ReplayState':
          
          
        case 'Role':
          
          
        case 'SessionTransport':
          
          
        case 'SignupRequest':
          return SignupRequest.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'StreamKey':
          return StreamKey.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'TokenRequest':
          return TokenRequest.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'UpdateChannelRequest':
          return UpdateChannelRequest.fromJson(value as Map<String, dynamic>) as ReturnType;
        case 'UpdateMeRequest':
          return UpdateMeRequest.fromJson(value as Map<String, dynamic>) as ReturnType;
        default:
          RegExpMatch? match;

          if (value is List && (match = _regList.firstMatch(targetType)) != null) {
            targetType = match![1]!; // ignore: parameter_assignments
            return value
              .map<BaseType>((dynamic v) => deserialize<BaseType, BaseType>(v, targetType, growable: growable))
              .toList(growable: growable) as ReturnType;
          }
          if (value is Set && (match = _regSet.firstMatch(targetType)) != null) {
            targetType = match![1]!; // ignore: parameter_assignments
            return value
              .map<BaseType>((dynamic v) => deserialize<BaseType, BaseType>(v, targetType, growable: growable))
              .toSet() as ReturnType;
          }
          if (value is Map && (match = _regMap.firstMatch(targetType)) != null) {
            targetType = match![1]!.trim(); // ignore: parameter_assignments
            return Map<String, BaseType>.fromIterables(
              value.keys as Iterable<String>,
              value.values.map((dynamic v) => deserialize<BaseType, BaseType>(v, targetType, growable: growable)),
            ) as ReturnType;
          }
          break;
    }
    throw Exception('Cannot deserialize');
  }