import { useState, useEffect, useRef } from "react";
import * as Speech from "expo-speech";
import {
  ExpoSpeechRecognitionModule as mic,
  useSpeechRecognitionEvent,
} from "expo-speech-recognition";
export function useVoice(done: (text: string) => void) {
  const [listening, listen] = useState(false),
    [talking, talk] = useState(false),
    [transcript, set] = useState(""),
    [error, fail] = useState("");
  const active = useRef(false);
  useSpeechRecognitionEvent("result", (e) => {
    if (!active.current) return;
    const t = e.results[0]?.transcript ?? "";
    set(t);
    if (e.isFinal && t) done(t);
  });
  useSpeechRecognitionEvent("error", (e) => {
    if (active.current && e.error !== "aborted")
      fail("Couldn’t hear that. Try again or type your answer.");
    listen(false);
  });
  useSpeechRecognitionEvent("end", () => {
    active.current = false;
    listen(false);
  });
  const stop = () => {
    active.current = false;
    talk(false);
    listen(false);
    void Speech.stop();
    try {
      mic.abort();
    } catch {
      /* microphone unavailable */
    }
  };
  useEffect(
    () => () => {
      active.current = false;
      void Speech.stop();
      try {
        mic.abort();
      } catch {
        /* microphone unavailable */
      }
    },
    [],
  );
  const start = async () => {
    try {
      if (listening) {
        mic.stop();
        return;
      }
      fail("");
      set("");
      const permission = await mic.requestPermissionsAsync();
      if (!permission.granted) throw Error();
      active.current = true;
      listen(true);
      mic.start({ lang: "en-IN", interimResults: true, continuous: false });
    } catch {
      active.current = false;
      listen(false);
      fail(
        "Voice input is unavailable. Check microphone access or use the fields below.",
      );
    }
  };
  const ask = (question: string) => {
    stop();
    set("");
    fail("");
    talk(true);
    Speech.speak(question, {
      language: "en-IN",
      onDone: () => {
        talk(false);
        void start();
      },
      onError: () => {
        talk(false);
        fail("Use the mic button to answer.");
      },
    });
  };
  return { listening, talking, transcript, error, ask, start, stop };
}
export function spokenAmount(text: string) {
  const cleaned = text.toLowerCase().replace(/,/g, "");
  const found = cleaned.match(/\d+(?:\.\d+)?/);
  const scale = cleaned.includes("lakh")
    ? 100000
    : cleaned.includes("thousand") || /\d\s?k\b/.test(cleaned)
      ? 1000
      : 1;
  if (found) return Math.round(Number(found[0]) * scale * 100);
  const words =
    "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
      " ",
    );
  const tens =
    "zero ten twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
  let sum = 0,
    n = 0;
  for (const word of cleaned.split(/[\s-]/)) {
    if (words.includes(word)) n += words.indexOf(word);
    else if (tens.includes(word)) n += tens.indexOf(word) * 10;
    else if (word === "hundred") n *= 100;
    else if (word === "thousand" || word === "lakh") {
      sum += n * (word === "lakh" ? 100000 : 1000);
      n = 0;
    }
  }
  return (sum + n) * 100;
}
