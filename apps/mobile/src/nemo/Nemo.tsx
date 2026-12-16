import { useEffect, useId, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withRepeat,
  withSequence,
  cancelAnimation,
} from "react-native-reanimated";
import { SvgXml } from "react-native-svg";
import * as Haptics from "expo-haptics";
import { art, type Mood } from "./art";
export default function Nemo({
  size = 140,
  expression = "idle",
  onPress,
  lookAt = 0,
}: {
  size?: number;
  expression?: Mood;
  onPress?: () => void;
  lookAt?: number;
}) {
  const [blink, setBlink] = useState(false),
    [beat, setBeat] = useState(false),
    [tap, setTap] = useState(false);
  const prefix = "n" + useId().replace(/[^a-z0-9]/gi, "");
  const float = useSharedValue(0),
    squish = useSharedValue(1);
  const mood = tap ? "excited" : expression;
  useEffect(() => {
    float.value = withRepeat(withTiming(1, { duration: 1800 }), -1, true);
    let timer: ReturnType<typeof setTimeout>;
    const loop = () => {
      timer = setTimeout(
        () => {
          setBlink(true);
          timer = setTimeout(() => {
            setBlink(false);
            loop();
          }, 135);
        },
        2100 + Math.random() * 3500,
      );
    };
    loop();
    return () => {
      clearTimeout(timer);
      cancelAnimation(float);
    };
  }, [float]);
  useEffect(() => {
    if (mood === "celebrating" || mood === "excited")
      squish.value = withSequence(
        withTiming(0.84, { duration: 100 }),
        withSpring(1.12),
        withSpring(1),
      );
    if (["idle", "happy", "concerned", "sleepy"].includes(mood)) return;
    const t = setInterval(
      () => setBeat((b) => !b),
      mood === "talking" ? 165 : 510,
    );
    return () => clearInterval(t);
  }, [mood, squish]);
  useEffect(() => {
    if (tap) {
      const t = setTimeout(() => setTap(false), 1200);
      return () => clearTimeout(t);
    }
  }, [tap]);
  const anim = useAnimatedStyle(() => ({
    transform: [
      { translateY: -size * (float.value * 0.028 + (squish.value - 1) * 0.65) },
      { scaleY: squish.value + float.value * 0.022 },
      { scaleX: 2 - squish.value + float.value * 0.01 },
    ],
  }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Nemo"
      onPress={() => {
        setTap(true);
        void Haptics.selectionAsync().catch(() => {});
        onPress?.();
      }}
      style={{ width: size, height: size }}
    >
      <View
        style={{
          position: "absolute",
          bottom: size * 0.107,
          alignSelf: "center",
          width: size * 0.55,
          height: size * 0.051,
          borderRadius: 100,
          backgroundColor: "#1356461a",
        }}
      />
      <Animated.View style={anim}>
        <SvgXml
          width={size}
          height={size}
          xml={art(mood, blink, beat, prefix, lookAt)}
        />
      </Animated.View>
    </Pressable>
  );
}
