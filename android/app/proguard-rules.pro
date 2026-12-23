# Preserve JNI methods and native bridge classes
-keepclasseswithmembernames class * {
    native <methods>;
}

-keep class com.owlmic.media.audio.Oboe { *; }
-keep class com.owlmic.media.codec.OpusEncoder { *; }
-keep class com.owlmic.media.codec.OpusEncoder$* { *; }
-keep class com.owlmic.media.codec.OpusDecoder { *; }
-keep class com.owlmic.media.codec.OpusDecoder$* { *; }

# Only Android 10 and newer load ThermalWatch, so its listener never reaches Android 8 and 9
# (#153). Merged into a shared class, it would.
-keep,allowobfuscation,allowshrinking class com.owlmic.ThermalWatch { *; }
