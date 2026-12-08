import { Plugin } from '@opencode/plugin/tui';
import type { ResolvedTheme } from '@opencode/theme/tui';
import { createEffect, createMemo, createSignal, onCleanup, Show } from 'solid-js';
import { indicator, type Snapshot } from './model.ts';
import { QuotaRpc, TokenControlRpc } from './rpc.ts';

type TokenControlStatus = 'inactive' | 'active' | 'paused';

export function QuotaIndicator(props: {
  snapshot: Snapshot | null;
  now: number;
  disconnected: boolean;
  theme: ResolvedTheme;
  tokenControl?: TokenControlStatus;
}) {
  const view = createMemo(() => indicator(props.snapshot, props.now, props.disconnected));
  const color = createMemo(() => {
    const tone = view().tone;
    return tone === 'muted' ? props.theme.text.muted : props.theme.text.feedback[tone].base;
  });
  return (
    <text fg={color()} wrapMode="word">
      {view().text}
      <Show when={props.tokenControl === 'active' || props.tokenControl === 'paused'}>
        <span style={{ fg: props.tokenControl === 'paused' ? '#f5a97f' : '#c6a0f6' }}>{' · ● Token Control'}</span>
      </Show>
    </text>
  );
}

function readTokenControl(context: Plugin.Context, sessionID: () => string | undefined) {
  const api = context.client.rpc(TokenControlRpc);
  const [result, setResult] = createSignal<{ sessionID: string; status: TokenControlStatus }>();
  const [revision, setRevision] = createSignal(0);
  const directory = createMemo(() => {
    const id = sessionID();
    if (!id) return;
    return context.data.session.get(id)?.location.directory ??
      context.location?.directory ?? context.data.location.default().directory;
  });
  onCleanup(api.events.on('changed', (event) => {
    const data = event.data as { sessionID: string };
    if (data.sessionID === sessionID()) setRevision((value) => value + 1);
  }));

  createEffect(() => {
    const id = sessionID();
    revision();
    if (!id) return;
    const location = { directory: directory() };
    const controller = new AbortController();
    onCleanup(() => controller.abort());
    void api.status({ sessionID: id }, { location, signal: controller.signal }).then((response) => {
      if (!controller.signal.aborted) setResult({ sessionID: id, ...(response as { status: TokenControlStatus }) });
    }).catch(() => {
      if (!controller.signal.aborted) setResult(undefined);
    });
  });
  return () => {
    const current = result();
    return current?.sessionID === sessionID() ? current?.status : undefined;
  };
}

export default Plugin.define({
  id: 'chatgpt-quota.tui',
  setup(context) {
    const [snapshot, setSnapshot] = createSignal<Snapshot | null>(null);
    const [disconnected, setDisconnected] = createSignal(false);
    const [now, setNow] = createSignal(Date.now());
    const controller = new AbortController();
    const api = context.client.rpc(QuotaRpc);
    let pending = false;
    let disposed = false;

    const refresh = async () => {
      if (pending || disposed) return;
      pending = true;
      try {
        const latest = await api.read({}, {
          location: context.location ?? context.data.location.default(),
          signal: controller.signal,
        }) as Snapshot;
        if (disposed) return;
        if (latest.status === 'error' && snapshot()?.status === 'ready') {
          setDisconnected(true);
        } else {
          setSnapshot(latest);
          setDisconnected(false);
        }
      } catch {
        if (!disposed) setDisconnected(true);
      } finally {
        pending = false;
        if (!disposed) setNow(Date.now());
      }
    };

    // A full-width row remains visible when the sidebar is hidden or narrow.
    const remove = context.ui.slot({
      after: 'prompt.footer',
      render: (input) => {
        const tokenControl = readTokenControl(context, () => input.sessionID);
        return (
          <box width="100%" paddingLeft={1} paddingRight={1}>
            <QuotaIndicator snapshot={snapshot()} now={now()} disconnected={disconnected()} theme={context.theme} tokenControl={tokenControl()} />
          </box>
        );
      },
    });
    const poll = setInterval(() => { void refresh(); }, 60000);
    const clock = setInterval(() => setNow(Date.now()), 15000);
    void refresh();

    return () => {
      disposed = true;
      controller.abort();
      clearInterval(poll);
      clearInterval(clock);
      remove();
    };
  },
});
