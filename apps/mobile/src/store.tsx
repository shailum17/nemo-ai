import {
  createContext,
  useContext,
  useRef,
  useState,
  useEffect,
  type ReactNode,
} from "react";
import { AppState, View } from "react-native";
import {
  emptyData,
  monthNow,
  snapshot,
  money,
  type Versioned,
  type Data,
} from "@nemo/shared";
import { ApiError, request, token, setToken, cloud, message } from "./lib/api";
import { Button, C, ErrorText, S, T } from "./ui";
import Nemo from "./nemo/Nemo";

function useWorkspace() {
  const [data, set] = useState<Data>(emptyData),
    [ready, readySet] = useState(false),
    [signed, sign] = useState(false),
    [error, problem] = useState(""),
    [month, select] = useState(monthNow),
    [refreshing, refresh] = useState(false);
  const version = useRef(0),
    current = useRef(data),
    pending = useRef(false),
    inFlight = useRef<Promise<void> | null>(null),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const save = async (): Promise<void> => {
    clearTimeout(timer.current);
    if (inFlight.current) {
      await inFlight.current;
      if (pending.current) return save();
      return;
    }
    if (!pending.current) return;
    const run = async () => {
      while (pending.current) {
        const target = current.current;
        const res = await request<{ version: number }>(
          "/workspace",
          { data: target, version: version.current },
          "PUT",
        );
        version.current = res.version;
        pending.current = current.current !== target;
      }
      problem("");
    };
    inFlight.current = run();
    try {
      await inFlight.current;
    } catch (e) {
      problem(message(e));
      throw e;
    } finally {
      inFlight.current = null;
    }
  };
  const update = (patch: Partial<Data> | ((v: Data) => Data)) => {
    const next =
      typeof patch === "function"
        ? patch(current.current)
        : { ...current.current, ...patch };
    current.current = next;
    set(next);
    pending.current = true;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      void save().catch(() => {});
    }, 400);
  };
  const load = async (discard = false) => {
    refresh(true);
    try {
      if (!discard) await save();
      if (await token()) {
        const state = await request<Versioned>("/workspace");
        if (pending.current && !discard) return;
        pending.current = false;
        if (cloud && !state.data.profile.name)
          state.data.profile.name =
            (await cloud.auth.getUser()).data.user?.user_metadata.name || "";
        current.current = state.data;
        set(state.data);
        version.current = state.version;
        sign(true);
      }
      problem("");
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        await setToken();
        sign(false);
        problem("");
      } else problem(message(e));
    } finally {
      readySet(true);
      refresh(false);
    }
  };
  useEffect(() => {
    void load();
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") void save().catch(() => {});
    });
    return () => {
      sub.remove();
      clearTimeout(timer.current);
    };
  }, []);
  const logout = async (remove = false) => {
    if (!remove) await save();
    if (remove) await request("/account", undefined, "DELETE");
    else if (!cloud) await request("/logout", {});
    clearTimeout(timer.current);
    pending.current = false;
    await setToken();
    sign(false);
    current.current = emptyData();
    set(current.current);
    select(monthNow());
    problem("");
  };
  return {
    data,
    update,
    save,
    load,
    logout,
    ready,
    signed,
    error,
    refreshing,
    month,
    select,
    s: snapshot(data, month),
    fmt: (n: number) => money(n, data.profile),
  };
}
const Store = createContext<ReturnType<typeof useWorkspace> | null>(null);
export function useApp() {
  return useContext(Store)!;
}
export function Provider({ children }: { children: ReactNode }) {
  const state = useWorkspace();
  if (!state.ready)
    return (
      <View style={[S.fill, S.center, { backgroundColor: C.pale }]}>
        <Nemo size={195} expression="thinking" />
        <T weight="heavy" size={34}>
          Nemo
        </T>
      </View>
    );
  return (
    <Store.Provider value={state}>
      <View style={S.fill}>
        {state.error ? (
          <View
            style={{ padding: 20, paddingTop: 48, backgroundColor: "#FFF5E4" }}
          >
            <ErrorText text={state.error} />
            <View style={S.row}>
              <Button kind="quiet" title="Retry" onPress={() => state.load()} />
              {state.error.includes("another device") && (
                <Button
                  kind="quiet"
                  title="Reload saved copy"
                  onPress={() => state.load(true)}
                />
              )}
            </View>
          </View>
        ) : null}
        {children}
      </View>
    </Store.Provider>
  );
}
