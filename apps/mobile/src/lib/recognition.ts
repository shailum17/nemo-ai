import { requireOptionalNativeModule } from "expo";
import type { ExpoSpeechRecognitionModule } from "expo-speech-recognition";
// Keep manual onboarding usable in clients built without the speech module.
export const mic = requireOptionalNativeModule<
  typeof ExpoSpeechRecognitionModule
>("ExpoSpeechRecognition");
