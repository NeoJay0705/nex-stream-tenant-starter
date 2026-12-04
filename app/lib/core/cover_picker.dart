import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';

/// An image chosen by the user: only what the upload needs.
class PickedImage {
  PickedImage({required this.name, required this.length, required this.read});

  /// In-memory image (tests, fixtures).
  factory PickedImage.memory(String name, Uint8List bytes) =>
      PickedImage(name: name, length: bytes.length, read: () async => bytes);

  final String name;
  final int length;
  final Future<Uint8List> Function() read;
}

/// Source of the cover image. The app uses `image_picker`; tests override [coverPickerProvider] (design D5).
abstract interface class CoverPicker {
  /// Null when the user cancelled.
  Future<PickedImage?> pick();
}

class GalleryCoverPicker implements CoverPicker {
  GalleryCoverPicker([ImagePicker? picker]) : _picker = picker ?? ImagePicker();

  final ImagePicker _picker;

  @override
  Future<PickedImage?> pick() async {
    final file = await _picker.pickImage(source: ImageSource.gallery);
    if (file == null) return null;
    return PickedImage(name: file.name, length: await file.length(), read: file.readAsBytes);
  }
}

final coverPickerProvider = Provider<CoverPicker>((ref) => GalleryCoverPicker());

const int kMaxCoverBytes = 5 * 1024 * 1024;

enum CoverProblem { badType, tooBig }

class ValidCover {
  const ValidCover(this.bytes, this.mimeType);

  final Uint8List bytes;
  final String mimeType;
}

/// Image type from the first bytes (the server checks the same way): JPEG, PNG or WebP; null otherwise.
String? sniffImageMime(Uint8List b) {
  if (b.length >= 3 && b[0] == 0xff && b[1] == 0xd8 && b[2] == 0xff) return 'image/jpeg';
  if (b.length >= 8 && b[0] == 0x89 && b[1] == 0x50 && b[2] == 0x4e && b[3] == 0x47) return 'image/png';
  if (b.length >= 12 &&
      String.fromCharCodes(b.sublist(0, 4)) == 'RIFF' &&
      String.fromCharCodes(b.sublist(8, 12)) == 'WEBP') {
    return 'image/webp';
  }
  return null;
}

/// Client-side checks (P13 cover rules): at most 5 MB, JPEG / PNG / WebP. The size is checked before the file is read.
Future<({ValidCover? cover, CoverProblem? problem})> validateCover(PickedImage image) async {
  if (image.length > kMaxCoverBytes) return (cover: null, problem: CoverProblem.tooBig);
  final bytes = await image.read();
  if (bytes.length > kMaxCoverBytes) return (cover: null, problem: CoverProblem.tooBig);
  final mime = sniffImageMime(bytes);
  if (mime == null) return (cover: null, problem: CoverProblem.badType);
  return (cover: ValidCover(bytes, mime), problem: null);
}
