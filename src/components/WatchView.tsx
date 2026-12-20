import React, { useEffect, useRef, useState } from 'react';
import { Bluetooth, Trash2, Unplug, Watch } from 'lucide-react';
import {
  formatShortDate,
  getTodayIso,
  SCHEMA_LIMITS,
  type WatchReading,
  type WatchReadingInput,
} from '../types';

interface WatchViewProps {
  readings: WatchReading[];
  loading: boolean;
  onSaveReading: (input: WatchReadingInput) => Promise<void>;
  onDeleteRequest: (type: 'watch', id: string, label: string) => void;
}

interface BleDevice {
  name?: string;
  gatt?: {
    connected: boolean;
    connect: () => Promise<{
      getPrimaryService: (service: string | number) => Promise<{
        getCharacteristic: (char: string | number) => Promise<{
          startNotifications: () => Promise<void>;
          readValue: () => Promise<DataView>;
          addEventListener: (event: string, listener: (e: Event) => void) => void;
          value?: DataView;
        }>;
      }>;
    }>;
    disconnect: () => void;
  };
  addEventListener: (event: string, listener: () => void) => void;
}

function parseHeartRate(value: DataView): number {
  const flags = value.getUint8(0);
  const is16Bit = flags & 0x1;
  return is16Bit ? value.getUint16(1, true) : value.getUint8(1);
}

export const WatchView: React.FC<WatchViewProps> = ({
  readings,
  loading,
  onSaveReading,
  onDeleteRequest,
}) => {
  const bluetoothSupported =
    typeof navigator !== 'undefined' &&
    'bluetooth' in (navigator as unknown as Record<string, unknown>);

  const [connecting, setConnecting] = useState(false);
  const [connectedName, setConnectedName] = useState<string | null>(null);
  const [liveBpm, setLiveBpm] = useState<number | null>(null);
  const [liveBattery, setLiveBattery] = useState<number | null>(null);
  const [bleError, setBleError] = useState<string | null>(null);
  const [savingLive, setSavingLive] = useState(false);
  const deviceRef = useRef<BleDevice | null>(null);

  // Manual watch sync form
  const [mDate, setMDate] = useState(getTodayIso());
  const [mDevice, setMDevice] = useState('Smartwatch');
  const [mHr, setMHr] = useState('');
  const [mSteps, setMSteps] = useState('');
  const [mCals, setMCals] = useState('');
  const [mBattery, setMBattery] = useState('');
  const [savingManual, setSavingManual] = useState(false);
  const [manualError, setManualError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (deviceRef.current?.gatt?.connected) {
        deviceRef.current.gatt.disconnect();
      }
    };
  }, []);

  const handleConnect = async () => {
    if (!bluetoothSupported) {
      setBleError(
        'Web Bluetooth is not supported in this browser. Use Chrome or Edge on Android/desktop to connect a BLE watch or heart-rate strap, or log stats manually below.'
      );
      return;
    }
    setConnecting(true);
    setBleError(null);
    try {
      const bt = (
        navigator as unknown as {
          bluetooth: {
            requestDevice: (options: {
              filters?: Array<{ services: Array<string | number> }>;
              optionalServices?: Array<string | number>;
            }) => Promise<BleDevice>;
          };
        }
      ).bluetooth;

      const device = await bt.requestDevice({
        filters: [{ services: ['heart_rate'] }],
        optionalServices: ['battery_service'],
      });
      deviceRef.current = device;

      device.addEventListener('gattserverdisconnected', () => {
        setConnectedName(null);
        setLiveBpm(null);
        setLiveBattery(null);
      });

      if (!device.gatt) throw new Error('GATT server unavailable on selected device.');
      const server = await device.gatt.connect();
      setConnectedName(device.name || 'Bluetooth Watch');

      const hrService = await server.getPrimaryService('heart_rate');
      const hrChar = await hrService.getCharacteristic('heart_rate_measurement');
      await hrChar.startNotifications();
      hrChar.addEventListener('characteristicvaluechanged', (event) => {
        const target = event.target as { value?: DataView };
        if (target.value) {
          setLiveBpm(parseHeartRate(target.value));
        }
      });

      try {
        const battService = await server.getPrimaryService('battery_service');
        const battChar = await battService.getCharacteristic('battery_level');
        const battVal = await battChar.readValue();
        setLiveBattery(battVal.getUint8(0));
      } catch {
        // Battery service is optional on some BLE devices
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.toLowerCase().includes('cancel')) {
        setBleError('Could not connect to smartwatch. Make sure Bluetooth and heart-rate broadcast are turned on.');
      }
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = () => {
    if (deviceRef.current?.gatt?.connected) {
      deviceRef.current.gatt.disconnect();
    }
    setConnectedName(null);
    setLiveBpm(null);
    setLiveBattery(null);
  };

  const handleSaveLiveSnapshot = async () => {
    if (!connectedName) return;
    setSavingLive(true);
    try {
      await onSaveReading({
        date: getTodayIso(),
        deviceName: connectedName,
        heartRateBpm: liveBpm ?? undefined,
        batteryPct: liveBattery ?? undefined,
        source: 'bluetooth',
      });
    } catch (err) {
      setBleError(err instanceof Error ? err.message : 'Could not save watch reading.');
    } finally {
      setSavingLive(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const hr = mHr.trim() !== '' ? Number(mHr) : undefined;
    const steps = mSteps.trim() !== '' ? Number(mSteps) : undefined;
    const cals = mCals.trim() !== '' ? Number(mCals) : undefined;
    const batt = mBattery.trim() !== '' ? Number(mBattery) : undefined;

    if (hr === undefined && steps === undefined && cals === undefined) {
      setManualError('Enter at least one reading (heart rate, steps, or active calories).');
      return;
    }

    setSavingManual(true);
    setManualError(null);
    try {
      await onSaveReading({
        date: mDate,
        deviceName: mDevice.trim() || 'Smartwatch',
        heartRateBpm: hr,
        steps,
        activeCalories: cals,
        batteryPct: batt,
        source: 'manual',
      });
      setMHr('');
      setMSteps('');
      setMCals('');
      setMBattery('');
    } catch (err) {
      setManualError(err instanceof Error ? err.message : 'Could not save reading.');
    } finally {
      setSavingManual(false);
    }
  };

  if (loading) {
    return <div className="h-64 bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      {/* Live Bluetooth Smartwatch Pairing */}
      <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-accent-soft text-accent-soft flex items-center justify-center shrink-0">
              <Watch className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F1F5F9]">
                Smartwatch &amp; Heart Rate Sync
              </h2>
              <p className="text-xs text-[#667085] dark:text-[#94A3B8] mt-0.5 leading-relaxed max-w-xl">
                Connect directly via Bluetooth Low Energy to any watch or strap supporting the standard
                Heart Rate Service (Garmin, Polar, Wahoo, Fitbit HR broadcast, and more).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!connectedName ? (
              <button
                type="button"
                onClick={handleConnect}
                disabled={connecting}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-accent hover:bg-accent-hover disabled:opacity-60 rounded-xl cursor-pointer whitespace-nowrap"
              >
                <Bluetooth className="w-4 h-4" />
                <span>{connecting ? 'Scanning...' : 'Connect Watch'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleDisconnect}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-[#344054] dark:text-[#E2E8F0] border border-[#D0D5DD] dark:border-[#30363D] hover:bg-[#F3F4F6] dark:hover:bg-[#1E293B] rounded-xl cursor-pointer whitespace-nowrap"
              >
                <Unplug className="w-4 h-4" />
                <span>Disconnect</span>
              </button>
            )}
          </div>
        </div>

        {!bluetoothSupported && (
          <p className="mt-4 text-xs text-[#B45309] dark:text-[#FCD34D] leading-relaxed">
            Direct Bluetooth pairing isn&apos;t supported in this browser (for example iOS Safari or
            Firefox). Use Chrome or Edge on Android/desktop for live BLE pairing, or log readings
            from Apple Watch, Garmin, or Fitbit manually below.
          </p>
        )}

        {bleError && (
          <p role="alert" className="mt-4 text-sm text-[#B91C1C] dark:text-[#FCA5A5]">
            {bleError}
          </p>
        )}

        {connectedName && (
          <div className="mt-6 pt-6 border-t border-[#EAECF0] dark:border-[#273142] grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
            <div>
              <div className="text-xs text-[#667085] dark:text-[#94A3B8]">Connected device</div>
              <div className="mt-1 text-base font-semibold text-[#111827] dark:text-[#F1F5F9] truncate">
                {connectedName}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#667085] dark:text-[#94A3B8]">Live heart rate</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-medium text-accent">
                {liveBpm !== null ? `${liveBpm} bpm` : 'Waiting...'}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#667085] dark:text-[#94A3B8]">Battery</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-medium text-[#111827] dark:text-[#F1F5F9]">
                {liveBattery !== null ? `${liveBattery}%` : '—'}
              </div>
            </div>
            <div className="sm:text-right">
              <button
                type="button"
                onClick={handleSaveLiveSnapshot}
                disabled={savingLive || (liveBpm === null && liveBattery === null)}
                className="px-4 py-2.5 min-h-[42px] text-sm font-medium text-white bg-accent hover:bg-accent-hover disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap"
              >
                {savingLive ? 'Saving...' : 'Save Snapshot'}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Manual Sync */}
      <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-6">
        <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9] mb-1">
          Log Watch Snapshot Manually
        </h3>
        <p className="text-xs text-[#667085] dark:text-[#94A3B8] mb-5">
          Record daily readings from Apple Watch, Wear OS, Garmin, Fitbit, or Oura.
        </p>

        <form onSubmit={handleManualSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div>
              <label htmlFor="wr-date" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                Date
              </label>
              <input
                id="wr-date"
                type="date"
                max={getTodayIso()}
                value={mDate}
                onChange={(e) => setMDate(e.target.value)}
                className="w-full px-3 py-2 min-h-[42px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
              />
            </div>
            <div className="lg:col-span-1">
              <label htmlFor="wr-device" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                Device
              </label>
              <input
                id="wr-device"
                type="text"
                maxLength={SCHEMA_LIMITS.watchDeviceNameMaxLength}
                value={mDevice}
                onChange={(e) => setMDevice(e.target.value)}
                className="w-full px-3 py-2 min-h-[42px] text-sm bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="wr-hr" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                Heart rate (bpm)
              </label>
              <input
                id="wr-hr"
                type="number"
                min={25}
                max={260}
                value={mHr}
                onChange={(e) => setMHr(e.target.value)}
                placeholder="68"
                className="w-full px-3 py-2 min-h-[42px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="wr-steps" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                Steps
              </label>
              <input
                id="wr-steps"
                type="number"
                min={0}
                max={200000}
                value={mSteps}
                onChange={(e) => setMSteps(e.target.value)}
                placeholder="8400"
                className="w-full px-3 py-2 min-h-[42px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="wr-cals" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                Active kcal
              </label>
              <input
                id="wr-cals"
                type="number"
                min={0}
                max={10000}
                value={mCals}
                onChange={(e) => setMCals(e.target.value)}
                placeholder="420"
                className="w-full px-3 py-2 min-h-[42px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="wr-batt" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                Battery %
              </label>
              <input
                id="wr-batt"
                type="number"
                min={0}
                max={100}
                value={mBattery}
                onChange={(e) => setMBattery(e.target.value)}
                placeholder="82"
                className="w-full px-3 py-2 min-h-[42px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
              />
            </div>
          </div>
          {manualError && <p className="text-sm text-[#B91C1C] dark:text-[#FCA5A5]">{manualError}</p>}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingManual}
              className="px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-accent hover:bg-accent-hover disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {savingManual ? 'Saving...' : 'Save Reading'}
            </button>
          </div>
        </form>
      </section>

      {/* Readings history */}
      <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E7EC] dark:border-[#273142]">
          <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9]">
            Synced Readings
          </h3>
        </div>
        {readings.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#667085] dark:text-[#94A3B8]">
            No smartwatch readings saved yet.
          </div>
        ) : (
          <ul className="divide-y divide-[#EAECF0] dark:divide-[#273142]">
            {readings.map((r) => (
              <li key={r.id} className="px-6 py-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#111827] dark:text-[#F1F5F9]">
                    {r.deviceName} ·{' '}
                    <span className="font-normal text-[#667085] dark:text-[#94A3B8]">
                      {r.source === 'bluetooth' ? 'Bluetooth' : 'Manual'}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-[#667085] dark:text-[#94A3B8] tabular-nums">
                    {formatShortDate(r.date)}
                    {r.heartRateBpm !== undefined ? ` · ${r.heartRateBpm} bpm` : ''}
                    {r.steps !== undefined ? ` · ${r.steps.toLocaleString()} steps` : ''}
                    {r.activeCalories !== undefined ? ` · ${r.activeCalories} kcal` : ''}
                    {r.batteryPct !== undefined ? ` · ${r.batteryPct}% battery` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteRequest('watch', r.id, `${r.deviceName} reading`)}
                  aria-label="Delete reading"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#667085] hover:text-[#B91C1C] hover:bg-[#FEF2F2] dark:hover:bg-[#3B1818] rounded-lg cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
