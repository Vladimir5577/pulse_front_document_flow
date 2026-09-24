import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { notificationsTopicUrl, POLL_LIFETIME_MS, startNotificationsFeed } from './notificationUtils';

const MINUTE = 60 * 1000;

class FakeEventSource {
  static last: FakeEventSource | null = null;
  onopen: (() => void) | null = null;
  onmessage: (() => void) | null = null;
  closed = false;

  constructor(public url: URL) {
    FakeEventSource.last = this;
  }

  close() {
    this.closed = true;
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('EventSource', FakeEventSource);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('startNotificationsFeed', () => {
  it('с Mercure: пачка пингов — один запрос, поллинг только раз в 5 минут', () => {
    const refresh = vi.fn();
    const stop = startNotificationsFeed(refresh, notificationsTopicUrl('http://hub/.well-known/mercure', 42));
    const source = FakeEventSource.last!;

    expect(source.url.searchParams.get('topic')).toBe('/notifications/user/42');
    expect(refresh).toHaveBeenCalledTimes(1);

    source.onmessage!();
    source.onmessage!();
    source.onmessage!();
    vi.advanceTimersByTime(300);
    expect(refresh).toHaveBeenCalledTimes(2);

    vi.advanceTimersByTime(MINUTE);
    expect(refresh).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(4 * MINUTE);
    expect(refresh).toHaveBeenCalledTimes(3);

    stop();
    expect(source.closed).toBe(true);
  });

  it('поллинг выключается через срок жизни и сам не возвращается', () => {
    const refresh = vi.fn();
    const stop = startNotificationsFeed(refresh, null);

    vi.advanceTimersByTime(MINUTE);
    expect(refresh).toHaveBeenCalledTimes(2);

    vi.advanceTimersByTime(POLL_LIFETIME_MS);
    const calls = refresh.mock.calls.length;
    vi.advanceTimersByTime(24 * 60 * MINUTE);
    expect(refresh).toHaveBeenCalledTimes(calls);

    stop();
  });

  it('без хаба или пользователя realtime выключен', () => {
    expect(notificationsTopicUrl('', 1)).toBeNull();
    expect(notificationsTopicUrl('http://hub/.well-known/mercure', null)).toBeNull();
    expect(notificationsTopicUrl('не url', 1)).toBeNull();
  });
});
