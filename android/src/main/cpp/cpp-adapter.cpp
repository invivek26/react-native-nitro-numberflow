#include <jni.h>
#include "NitroNumberflowOnLoad.hpp"

JNIEXPORT jint JNICALL JNI_OnLoad(JavaVM* vm, void*) {
  return margelo::nitro::nitronumberflow::initialize(vm);
}
