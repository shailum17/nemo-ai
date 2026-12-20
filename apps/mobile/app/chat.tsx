import { useEffect, useState, useRef } from "react";
import { ScrollView, View, KeyboardAvoidingView, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import {
  ArrowLeft,
  History,
  Plus,
  Trash2,
  Send,
  Mic,
  Square,
} from "lucide-react-native";
import {
  newId,
  prompts,
  prettyMonth,
  type Chat,
  type Message,
} from "@nemo/shared";
import { useApp } from "../src/store";
import { Guard } from "../src/Navigation";
import Nemo from "../src/nemo/Nemo";
import { useVoice } from "../src/lib/voice";
import { request, message } from "../src/lib/api";
import {
  S,
  C,
  T,
  Tap,
  Round,
  Head,
  Field,
  Sheet,
  Muted,
  Button,
  Empty,
  ErrorText,
  Chip,
  haptic,
} from "../src/ui";

function historyTime(updated: string) {
  const date = new Date(updated);
  if (Number.isNaN(date.getTime()) || !updated.includes("T")) return updated;
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function ChatPage() {
  return (
    <Guard>
      <Room />
    </Guard>
  );
}
function Room() {
  const { data, update, save, month } = useApp();
  const params = useLocalSearchParams<{ ask?: string; history?: string }>();
  const [text, set] = useState(params.ask || ""),
    [id, select] = useState(newId),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [history, show] = useState(!!params.history),
    [remove, ask] = useState(""),
    [speaking, talk] = useState(false);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const voice = useVoice(set);
  const chat = data.chats.find((c) => c.id === id);
  const messages = chat?.messages ?? [];
  const mood = messages.at(-1)?.mood || "happy";
  const open = (v: string) => {
    show(false);
    select(v);
    set("");
    fail("");
    ask("");
    voice.stop();
  };
  const send = async (question: string) => {
    const q = question.trim();
    if (!q || busy) return;
    voice.stop();
    wait(true);
    fail("");
    set("");
    const user: Message = { role: "user", text: q };
    const push = (items: Message[]) => {
      const next: Chat = {
        id,
        title: chat?.title || q.slice(0, 60),
        messages: items,
        updated: new Date().toISOString(),
      };
      update((d) => ({
        ...d,
        chats: [next, ...d.chats.filter((c) => c.id !== id)],
      }));
    };
    const next =
      messages.at(-1)?.role === "user" && messages.at(-1)?.text === q
        ? messages
        : [...messages, user];
    push(next);
    try {
      await save();
      const answer = await request<Message>("/chat/" + id, {
        question: q,
        month,
      });
      push([...next, answer]);
      haptic();
      talk(true);
    } catch (e) {
      fail(message(e));
      set(q);
    } finally {
      wait(false);
    }
  };
  useEffect(() => {
    if (speaking) {
      const t = setTimeout(() => talk(false), 1450);
      return () => clearTimeout(t);
    }
  }, [speaking]);
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{
        flex: 1,
        paddingTop: insets.top + 10,
        paddingBottom: insets.bottom + 12,
      }}
    >
      <View style={[S.between, { paddingHorizontal: 14 }]}>
        <Round
          label="Back"
          icon={ArrowLeft}
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/")
          }
        />
        <View style={S.fill}>
          <Head>Ask Nemo</Head>
          <Muted>{prettyMonth(month)}</Muted>
        </View>
        <Round
          icon={History}
          label="Chat history"
          onPress={() => {
            if (!busy) show(true);
          }}
        />
        <Round
          icon={Plus}
          label="New conversation"
          onPress={() => {
            if (!busy) open(newId());
          }}
        />
      </View>
      <View style={{ alignItems: "center" }}>
        <Nemo
          size={messages.length ? 96 : 146}
          expression={
            voice.listening
              ? "listening"
              : busy
                ? "thinking"
                : speaking
                  ? "talking"
                  : mood
          }
        />
      </View>
      <ScrollView
        ref={scroll}
        onContentSizeChange={() =>
          scroll.current?.scrollToEnd({ animated: true })
        }
        contentContainerStyle={{
          paddingHorizontal: 18,
          gap: 12,
          paddingBottom: 18,
        }}
        keyboardShouldPersistTaps="handled"
      >
        {!messages.length && (
          <View style={S.center}>
            <Head>What’s on your mind?</Head>
            <T color={C.soft} style={{ textAlign: "center" }}>
              I can check your spending, budgets and savings using your saved
              figures.
            </T>
          </View>
        )}
        {messages.map((v, i) => (
          <View
            key={i}
            style={{
              paddingVertical: 12,
              paddingHorizontal: 16,
              borderRadius: 20,
              backgroundColor: v.role === "user" ? C.deep : C.white,
              maxWidth: "91%",
              alignSelf: v.role === "user" ? "flex-end" : "flex-start",
            }}
          >
            <T color={v.role === "user" ? C.white : C.ink}>{v.text}</T>
          </View>
        ))}
        {busy && <Muted>Checking your numbers…</Muted>}
        <ErrorText text={error || voice.error} />
        {!!error && (
          <Button title="Retry" kind="light" onPress={() => send(text)} />
        )}
      </ScrollView>
      <View style={{ paddingHorizontal: 15, gap: 10 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
          keyboardShouldPersistTaps="handled"
        >
          {(messages.length
            ? ["And last month?", "Show my goals", ...prompts]
            : prompts
          ).map((q) => (
            <Chip key={q} title={q} onPress={() => send(q)} />
          ))}
        </ScrollView>
        <View style={S.row}>
          <Round
            label="Voice question"
            icon={voice.listening ? Square : Mic}
            onPress={voice.start}
          />
          <View style={S.fill}>
            <Field
              maxLength={500}
              placeholder={
                voice.listening ? "Listening…" : "Ask about your money"
              }
              value={voice.listening ? voice.transcript : text}
              onChangeText={set}
              onSubmitEditing={() => send(text)}
              editable={!busy}
            />
          </View>
          <Round
            bg={C.mint}
            icon={Send}
            label="Send"
            onPress={() => send(text)}
          />
        </View>
      </View>
      {history && (
        <Sheet
          close={() => {
            show(false);
            ask("");
          }}
          title="Your conversations"
        >
          <Button
            icon={Plus}
            title="New conversation"
            onPress={() => open(newId())}
          />
          {!data.chats.length && (
            <Empty text="Your saved chats will appear here." />
          )}
          {data.chats.map((c) => (
            <View key={c.id} style={S.group}>
              <View style={S.row}>
                <Tap style={{ flex: 1, gap: 4 }} onPress={() => open(c.id)}>
                  <T weight="bold" lines={1}>
                    {c.title}
                  </T>
                  <T color={C.soft} size={13} lines={1}>
                    {c.messages.at(-1)?.text}
                  </T>
                  <Muted>{historyTime(c.updated)}</Muted>
                </Tap>
                <Round
                  icon={Trash2}
                  label="Delete chat"
                  onPress={() => ask(c.id)}
                />
              </View>
              {remove === c.id && (
                <Button
                  title="Confirm delete"
                  kind="danger"
                  onPress={() => {
                    update({ chats: data.chats.filter((x) => x.id !== c.id) });
                    if (c.id === id) select(newId());
                    ask("");
                  }}
                />
              )}
            </View>
          ))}
          {!!data.chats.length && (
            <Button
              kind="danger"
              title={
                remove === "all" ? "Confirm clear all" : "Clear all history"
              }
              onPress={() => {
                if (remove === "all") {
                  update({ chats: [] });
                  open(newId());
                } else ask("all");
              }}
            />
          )}
        </Sheet>
      )}
    </KeyboardAvoidingView>
  );
}
