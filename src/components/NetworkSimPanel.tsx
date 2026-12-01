import { useState, type FormEvent } from 'react';
import { Globe, Radio, Send, Wifi } from 'lucide-react';
import type { Esp32BoardSpec, Esp32State } from '../types/micropython';

interface NetworkSimPanelProps {
  espState: Esp32State;
  boardSpec: Esp32BoardSpec;
  onInjectMqttMessage: (topic: string, payload: string) => void;
}

export function NetworkSimPanel({
  espState,
  boardSpec,
  onInjectMqttMessage,
}: NetworkSimPanelProps) {
  const [topic, setTopic] = useState('esp32/cmd');
  const [payload, setPayload] = useState('LED_ON');

  const handleSendBrokerMsg = (e: FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || !payload.trim()) return;
    onInjectMqttMessage(topic.trim(), payload.trim());
  };

  return (
    <div className="bg-md-card rounded-3xl border border-md-outline-variant/60 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-md-outline-variant/40">
        <div className="flex items-center gap-2 min-w-0">
          <Globe className="w-4 h-4 text-md-primary shrink-0" />
          <h3 className="font-display text-base font-semibold text-md-on-surface truncate">
            Wi-Fi, MQTT &amp; HTTP Simulator
          </h3>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl font-mono text-[11px] font-semibold ${
            espState.wifi.connected
              ? 'bg-md-secondary-container text-md-on-secondary-container'
              : 'bg-md-surface-container-low text-md-on-surface-variant border border-md-outline-variant'
          }`}
        >
          <Wifi className="w-3.5 h-3.5" />
          <span>
            {espState.wifi.connected
              ? `${espState.wifi.ssid || 'STA'} · ${espState.wifi.ip}`
              : boardSpec.wifi
                ? 'Radio Standby'
                : 'No Wi-Fi Hardware'}
          </span>
        </span>
      </div>

      {/* MQTT Broker Simulator */}
      <div className="bg-md-surface-container-low rounded-2xl border border-md-outline-variant/50 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-md-on-surface">
            <Radio className="w-3.5 h-3.5 text-md-primary" />
            MQTT Broker Pub/Sub
          </span>
          <span className="font-mono text-[11px] text-md-on-surface-variant">
            Subs: {espState.mqttSubscribed.length > 0 ? espState.mqttSubscribed.join(', ') : 'none'}
          </span>
        </div>

        <form onSubmit={handleSendBrokerMsg} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Topic (e.g. esp32/cmd)"
            aria-label="MQTT topic to inject"
            className="flex-1 min-w-[120px] min-h-[34px] px-2.5 rounded-xl bg-md-card border border-md-outline-variant font-mono text-xs text-md-on-surface focus:outline-none focus:border-md-primary"
          />
          <input
            type="text"
            value={payload}
            onChange={(e) => setPayload(e.target.value)}
            placeholder="Payload"
            aria-label="MQTT payload to inject"
            className="flex-1 min-w-[100px] min-h-[34px] px-2.5 rounded-xl bg-md-card border border-md-outline-variant font-mono text-xs text-md-on-surface focus:outline-none focus:border-md-primary"
          />
          <button
            type="submit"
            className="min-h-[34px] px-3 rounded-xl bg-md-primary text-md-on-primary text-xs font-semibold inline-flex items-center gap-1 shrink-0"
          >
            <Send className="w-3 h-3" />
            <span>Push to Inbox</span>
          </button>
        </form>

        <div className="max-h-36 overflow-y-auto space-y-1.5 font-mono text-[11px]">
          {espState.mqttLog.length === 0 ? (
            <div className="text-md-on-surface-variant py-2 text-center font-sans text-xs">
              Run <code className="font-mono">umqtt.simple.MQTTClient</code> to log broker packets here.
            </div>
          ) : (
            [...espState.mqttLog].reverse().map((pkt) => (
              <div
                key={pkt.id}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-md-card border border-md-outline-variant/40"
              >
                <div className="min-w-0 truncate">
                  <span
                    className={`inline-block mr-1.5 font-bold uppercase ${
                      pkt.direction === 'pub'
                        ? 'text-sky-600 dark:text-sky-400'
                        : pkt.direction === 'sub'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    [{pkt.direction}]
                  </span>
                  <span className="font-semibold text-md-on-surface">{pkt.topic}</span>
                  <span className="text-md-on-surface-variant"> → {pkt.payload}</span>
                </div>
                <span className="text-[10px] text-md-on-surface-variant shrink-0">{pkt.timestamp}</span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* HTTP Request Log */}
      <div className="bg-md-surface-container-low rounded-2xl border border-md-outline-variant/50 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-md-on-surface">HTTP Client Traffic (urequests)</span>
          <span className="font-mono text-[11px] text-md-on-surface-variant tabular-nums">
            {espState.httpLog.length} requests
          </span>
        </div>

        <div className="max-h-36 overflow-y-auto space-y-1.5 font-mono text-[11px]">
          {espState.httpLog.length === 0 ? (
            <div className="text-md-on-surface-variant py-2 text-center font-sans text-xs">
              Call <code className="font-mono">urequests.get(...)</code> or <code className="font-mono">post(...)</code> to inspect simulated responses.
            </div>
          ) : (
            [...espState.httpLog].reverse().map((entry) => (
              <div
                key={entry.id}
                className="px-2.5 py-2 rounded-xl bg-md-card border border-md-outline-variant/40 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-md-on-surface">
                    <span className="text-md-primary mr-1.5">{entry.method}</span>
                    {entry.url}
                  </span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold shrink-0">
                    {entry.status} OK
                  </span>
                </div>
                <div className="text-[10px] text-md-on-surface-variant truncate">
                  {entry.responsePreview}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
