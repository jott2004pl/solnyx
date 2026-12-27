# Keep Capacitor bridge and JS interface methods
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.getcapacitor.** { *; }
-keep class app.solnyx.sky.** { *; }

# Keep annotation attributes used by Capacitor plugins
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod
