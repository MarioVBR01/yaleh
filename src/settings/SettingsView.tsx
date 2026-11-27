/**
 * @file SettingsView.tsx
 * @description Configuración del escritorio (ORION #7): Sesión, Modo nocturno, IA Local,
 * Datos, Cuenta de Google, Apariencia y accesibilidad, Perfil y Acerca de.
 * Regla: nunca afloja el kiosko. Con `inSession`, lo que afecta a la sesión se muestra
 * deshabilitado (se cambia desde la pantalla de inicio); el proceso principal lo vuelve a comprobar.
 */

import { useEffect, useState, type ReactNode } from 'react';
import { BellRing, Database, Info, KeyRound, Moon, Sparkles, Timer, Type, User } from 'lucide-react';
import { LIMITS, LOCAL_AI } from '@shared/config';
import {
  ALARM_SOUNDS,
  END_WARNING_MAX_MINUTES,
  PROFILE_NAME_MAX,
  TEXT_SCALES,
  type AlarmSound,
  type SettingsPatch,
  type SettingsSnapshot,
  type TextScale,
} from '@shared/settings';
import { useApp } from '../context/AppContext';
import { getElectronAPI } from '../lib/electron';
import LocalAiCard, { ipcErrorMessage } from '../phases/LocalAiCard';
import { playAlarm } from '../lib/alarm';
import FolderPicker from '../panels/FolderPicker';
import { usePomodoroOptional } from '../pomodoro/PomodoroContext';

const LOCKED_NOTE = 'Se cambia desde la pantalla de inicio, fuera de la sesión.';

function Section({ icon, title, children, locked }: { icon: ReactNode; title: string; children: ReactNode; locked?: boolean }) {
  return (
    <section className="p-4 rounded-2xl bg-surface border border-line" aria-label={title}>
      <h2 className="text-ink font-semibold text-sm flex items-center gap-2 mb-3">
        <span className="text-accent">{icon}</span> {title}
      </h2>
      {locked && <p className="text-ink-subtle text-[11px] mb-3">{LOCKED_NOTE}</p>}
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-ink-soft text-sm">{label}</p>
        {hint && <p className="text-ink-subtle text-[11px]">{hint}</p>}
      </div>
      <div className="flex-shrink-0 flex items-center gap-2">{children}</div>
    </div>
  );
}

interface DataMessageState {
  kind: 'folder' | 'export' | 'clear' | 'google';
  ok: boolean;
  text: string;
}

function DataMessage({ message, kind }: { message: DataMessageState | null; kind: DataMessageState['kind'] }) {
  if (!message || message.kind !== kind) return null;
  return (
    <p role={message.ok ? 'status' : 'alert'} className={`text-[11px] break-all ${message.ok ? 'text-success' : 'text-danger'}`}>
      {message.text}
    </p>
  );
}

function Switch({ checked, onChange, disabled, label }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative w-10 h-5 rounded-full border transition-colors disabled:opacity-50 ${
        checked ? 'bg-accent border-accent' : 'bg-surface-raised border-line'
      }`}
    >
      <span className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-ink transition-all ${checked ? 'left-5' : 'left-0.5'}`} />
    </button>
  );
}

const button =
  'px-3 py-1.5 rounded-lg text-xs border border-line text-ink-soft hover:text-ink hover:border-line-strong disabled:opacity-50';

export default function SettingsView({ inSession }: { inSession: boolean }) {
  const { state, dispatch } = useApp();
  const api = getElectronAPI();
  const pomodoro = usePomodoroOptional();
  const snapshot = state.settings;
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [version, setVersion] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [minutesDraft, setMinutesDraft] = useState('');
  const [warningDraft, setWarningDraft] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  // Sección Datos (ORION #25): el resultado se muestra al lado del botón, no arriba de la página.
  const [choosingFolder, setChoosingFolder] = useState(false);
  const [dataBusy, setDataBusy] = useState(false);
  const [dataMessage, setDataMessage] = useState<DataMessageState | null>(null);

  useEffect(() => {
    if (!api) return;
    void api.settings.get().then(s => dispatch({ type: 'SET_SETTINGS', payload: s }));
    void api.getAppInfo().then(info => setVersion(info.version));
  }, [api, dispatch]);

  // Los campos se rellenan solo cuando cambia el valor guardado (no con cada copia nueva de la
  // configuración), para no pisar lo que el estudiante está escribiendo.
  const savedName = snapshot?.profileName ?? '';
  const savedMinutes = snapshot?.settings.defaultSessionMinutes?.toString() ?? '';
  const savedWarning = snapshot ? String(snapshot.settings.endWarningMinutes) : '';
  useEffect(() => setNameDraft(savedName), [savedName]);
  useEffect(() => setMinutesDraft(savedMinutes), [savedMinutes]);
  useEffect(() => setWarningDraft(savedWarning), [savedWarning]);

  if (!api || !snapshot) {
    return <p className="p-6 text-sm text-ink-subtle">La configuración está disponible en la aplicación de escritorio.</p>;
  }
  const { settings } = snapshot;

  const run = async (action: () => Promise<SettingsSnapshot | void>, success?: string) => {
    setMessage(null);
    try {
      const next = await action();
      if (next) dispatch({ type: 'SET_SETTINGS', payload: next });
      if (success) setMessage({ ok: true, text: success });
    } catch (error) {
      setMessage({ ok: false, text: ipcErrorMessage(error) });
    }
  };
  const update = (patch: SettingsPatch) => run(() => api.settings.update(patch));

  const dataAction = async (kind: DataMessageState['kind'], action: () => Promise<string>) => {
    setDataMessage(null);
    setDataBusy(true);
    try {
      setDataMessage({ kind, ok: true, text: await action() });
    } catch (error) {
      setDataMessage({ kind, ok: false, text: ipcErrorMessage(error) });
    } finally {
      setDataBusy(false);
    }
  };

  const saveMinutes = () => {
    const trimmed = minutesDraft.trim();
    const value = trimmed === '' ? null : Number(trimmed);
    if (value !== null && (!Number.isInteger(value) || value < LIMITS.minSessionMinutes || value > LIMITS.maxSessionMinutes)) {
      setMessage({ ok: false, text: `La duración predeterminada debe estar entre ${LIMITS.minSessionMinutes} y ${LIMITS.maxSessionMinutes} minutos.` });
      return;
    }
    if (value !== settings.defaultSessionMinutes) void update({ defaultSessionMinutes: value });
  };

  /** Aviso de fin: minutos libres de 0 (desactivado) a 60, como el aviso de batería baja. */
  const saveWarning = () => {
    const value = Number(warningDraft.trim() === '' ? '0' : warningDraft.trim());
    if (!Number.isInteger(value) || value < 0 || value > END_WARNING_MAX_MINUTES) {
      setMessage({ ok: false, text: `El aviso de fin debe estar entre 1 y ${END_WARNING_MAX_MINUTES} minutos (0 para desactivarlo).` });
      return;
    }
    if (value !== settings.endWarningMinutes) void update({ endWarningMinutes: value });
  };

  return (
    <div className="h-full overflow-y-auto bg-canvas p-5">
      <div className="max-w-2xl mx-auto space-y-4">
        <div>
          <h1 className="text-xl font-bold text-ink mb-1">⚙️ Configuración</h1>
          <p className="text-ink-muted text-sm">
            {inSession
              ? 'Durante la sesión solo se cambia lo que no afecta al bloqueo ni al tiempo: accesibilidad, sonido y avisos, y tu nombre.'
              : 'Los cambios se guardan en este equipo.'}
          </p>
        </div>

        {message && (
          <p
            role={message.ok ? 'status' : 'alert'}
            className={`p-3 rounded-xl border text-sm ${message.ok ? 'bg-success/10 border-success/30' : 'bg-danger/10 border-danger/30'} text-ink-soft`}
          >
            {message.text}
          </p>
        )}

        <Section icon={<Timer size={16} />} title="Sesión" locked={inSession}>
          <Row label="Duración predeterminada" hint={`Se propone al elegir el tiempo (${LIMITS.minSessionMinutes}–${LIMITS.maxSessionMinutes} min). Vacío: sin predeterminada.`}>
            <input
              type="number"
              min={LIMITS.minSessionMinutes}
              max={LIMITS.maxSessionMinutes}
              value={minutesDraft}
              disabled={inSession}
              aria-label="Duración predeterminada en minutos"
              onChange={e => setMinutesDraft(e.target.value)}
              onBlur={saveMinutes}
              onKeyDown={e => {
                if (e.key === 'Enter') saveMinutes();
              }}
              placeholder="—"
              className="w-20 bg-canvas border border-line focus:border-accent rounded-lg px-2 py-1 text-sm text-ink text-center focus:outline-none disabled:opacity-50"
            />
            <span className="text-ink-subtle text-xs">min</span>
          </Row>
          <Row label="Permitir extender la sesión" hint="Al terminar, ofrecer +15, +25 o +50 minutos.">
            <Switch
              label="Permitir extender la sesión"
              checked={settings.allowExtend}
              disabled={inSession}
              onChange={v => void update({ allowExtend: v })}
            />
          </Row>
        </Section>

        <Section icon={<Moon size={16} />} title="Modo nocturno">
          <Row label="Modo oscuro" hint="Negro cálido para concentrarte; apagado, el modo claro. Se puede cambiar durante la sesión.">
            <Switch label="Modo oscuro" checked={settings.darkMode} onChange={v => void update({ darkMode: v })} />
          </Row>
        </Section>

        <Section icon={<Sparkles size={16} />} title="IA Local" locked={inSession}>
          {inSession ? (
            <p className="text-ink-soft text-sm">
              Estado: {state.localAi?.state === 'installed' ? 'instalado' : state.localAi?.state === 'unsupported' ? 'este equipo no cumple los requisitos' : 'no instalado'}
            </p>
          ) : (
            <div className="-mt-6">
              <LocalAiCard />
            </div>
          )}
          <Row label="Procesamiento" hint="La tarjeta gráfica suele empezar a responder antes; el procesador funciona en cualquier equipo.">
            <select
              value={settings.localAiGpu}
              disabled={inSession}
              aria-label="Procesamiento de la IA Local"
              onChange={e => void update({ localAiGpu: e.target.value as 'auto' | 'cpu' })}
              className="bg-canvas border border-line rounded-lg px-2 py-1 text-sm text-ink disabled:opacity-50"
            >
              <option value="auto">Tarjeta gráfica si hay</option>
              <option value="cpu">Solo el procesador</option>
            </select>
          </Row>
        </Section>

        <Section icon={<Database size={16} />} title="Datos">
          <Row label="Carpeta de exportaciones" hint={snapshot.exportDirResolved}>
            <button className={button} onClick={() => setChoosingFolder(true)}>
              Cambiar
            </button>
            {settings.exportDir && (
              <button
                className={button}
                onClick={() =>
                  void dataAction('folder', async () => {
                    dispatch({ type: 'SET_SETTINGS', payload: await api.settings.resetExportDir() });
                    return 'La carpeta volvió a Documentos\\YALEH.';
                  })
                }
              >
                Restablecer
              </button>
            )}
          </Row>
          <DataMessage message={dataMessage} kind="folder" />
          <Row label="Exportar historial" hint="PDF con todas las sesiones, en la carpeta de exportaciones.">
            <button
              className={button}
              disabled={dataBusy}
              onClick={() =>
                void dataAction('export', async () => {
                  const result = await api.exportSessionHistoryPdf();
                  if (!result.ok) throw new Error(result.message);
                  return `Guardado en ${result.path}`;
                })
              }
            >
              {dataBusy ? 'Exportando…' : 'Exportar PDF'}
            </button>
          </Row>
          <DataMessage message={dataMessage} kind="export" />
          <Row
            label="Borrar historial y estadísticas"
            hint={inSession ? 'Disponible fuera de la sesión, desde la pantalla de inicio.' : 'Borra las sesiones guardadas en este equipo. No se puede deshacer.'}
          >
            {confirmClear ? (
              <>
                <button
                  className={`${button} border-danger text-danger`}
                  onClick={() => {
                    setConfirmClear(false);
                    void dataAction('clear', async () => {
                      const deleted = await api.clearSessionHistory();
                      return `Se borraron ${deleted} sesiones. El historial y las estadísticas quedaron vacíos.`;
                    });
                  }}
                >
                  Sí, borrar
                </button>
                <button className={button} onClick={() => setConfirmClear(false)}>
                  Cancelar
                </button>
              </>
            ) : (
              <button className={`${button} disabled:cursor-not-allowed`} disabled={inSession} onClick={() => setConfirmClear(true)} title={inSession ? 'Disponible fuera de la sesión' : undefined}>
                Borrar
              </button>
            )}
          </Row>
          {confirmClear && <p className="text-[11px] text-danger">¿Seguro? Se borran todas las sesiones de este equipo.</p>}
          <DataMessage message={dataMessage} kind="clear" />
        </Section>
        {choosingFolder && (
          <FolderPicker
            title="Carpeta de exportaciones"
            confirmLabel="Usar esta carpeta"
            onCancel={() => setChoosingFolder(false)}
            onSelect={folder => {
              setChoosingFolder(false);
              void dataAction('folder', async () => {
                dispatch({ type: 'SET_SETTINGS', payload: await api.settings.setExportDir(folder) });
                return `Las exportaciones se guardarán en ${folder}`;
              });
            }}
          />
        )}

        <Section icon={<KeyRound size={16} />} title="Cuenta de Google" locked={inSession}>
          <Row
            label="Recordar mi cuenta de Google en este equipo"
            hint="Úsala solo en tu computadora personal. En computadoras compartidas déjala apagada: el siguiente estudiante entraría con tu cuenta."
          >
            <Switch
              label="Recordar mi cuenta de Google en este equipo"
              checked={settings.rememberGoogleAccount}
              disabled={inSession}
              onChange={v => void update({ rememberGoogleAccount: v })}
            />
          </Row>
          {!inSession && (
            <Row label="Cerrar sesión de Google en este equipo" hint="Borra la cuenta que las herramientas tienen guardada.">
              <button
                className={button}
                disabled={dataBusy}
                onClick={() =>
                  void dataAction('google', async () => {
                    await api.settings.forgetGoogleAccount();
                    return 'Listo: la próxima vez Google te pedirá la cuenta.';
                  })
                }
              >
                Cerrar sesión de Google
              </button>
            </Row>
          )}
          <DataMessage message={dataMessage} kind="google" />
        </Section>

        <Section icon={<Type size={16} />} title="Apariencia y accesibilidad">
          <Row label="Tamaño del texto">
            {(Object.keys(TEXT_SCALES) as TextScale[]).map(scale => (
              <button
                key={scale}
                onClick={() => void update({ textScale: scale })}
                aria-pressed={settings.textScale === scale}
                className={`${button} ${settings.textScale === scale ? 'border-accent text-ink bg-accent/10' : ''}`}
              >
                {TEXT_SCALES[scale].label}
              </button>
            ))}
          </Row>
          <Row label="Alto contraste" hint="Textos y bordes más claros sobre fondos más oscuros.">
            <Switch label="Alto contraste" checked={settings.highContrast} onChange={v => void update({ highContrast: v })} />
          </Row>
          <Row label="Tipografía para dislexia" hint="OpenDyslexic: letras con la base más marcada, más fáciles de distinguir.">
            <Switch label="Tipografía para dislexia" checked={settings.dyslexiaFont} onChange={v => void update({ dyslexiaFont: v })} />
          </Row>
          <Row label="Reducir animaciones" hint="Menos movimiento en pantalla, para concentrarse mejor.">
            <Switch label="Reducir animaciones" checked={settings.reduceMotion} onChange={v => void update({ reduceMotion: v })} />
          </Row>
        </Section>

        <Section icon={<BellRing size={16} />} title="Sonido y avisos">
          <Row label="Volumen de las alarmas" hint="Pomodoro y aviso de fin de sesión.">
            <input
              type="range"
              min={0}
              max={100}
              step={10}
              value={settings.alarmVolume}
              aria-label="Volumen de las alarmas"
              onChange={e => void update({ alarmVolume: Number(e.target.value) })}
              className="w-28 accent-accent"
            />
            <span className="text-ink-subtle text-xs w-9 text-right">{settings.alarmVolume}%</span>
          </Row>
          <Row label="Sonido de las alarmas">
            <select
              value={settings.alarmSound}
              aria-label="Sonido de las alarmas"
              onChange={e => void update({ alarmSound: e.target.value as AlarmSound })}
              className="bg-canvas border border-line rounded-lg px-2 py-1 text-sm text-ink"
            >
              {(Object.keys(ALARM_SOUNDS) as AlarmSound[]).map(sound => (
                <option key={sound} value={sound}>
                  {ALARM_SOUNDS[sound]}
                </option>
              ))}
            </select>
            <button className={button} onClick={() => playAlarm(settings.alarmSound, settings.alarmVolume, 'end')}>
              Probar
            </button>
          </Row>
          <Row
            label="Aviso antes de que termine"
            hint={`Como el aviso de batería baja: elige a partir de qué minuto te avisa (1 a ${END_WARNING_MAX_MINUTES}; 0 lo desactiva).`}
          >
            <input
              type="number"
              min={0}
              max={END_WARNING_MAX_MINUTES}
              value={warningDraft}
              aria-label="Minutos del aviso antes de que termine"
              onChange={e => setWarningDraft(e.target.value)}
              onBlur={saveWarning}
              onKeyDown={e => {
                if (e.key === 'Enter') saveWarning();
              }}
              className="w-16 bg-canvas border border-line focus:border-accent rounded-lg px-2 py-1 text-sm text-ink text-center focus:outline-none"
            />
            <span className="text-ink-subtle text-xs">{settings.endWarningMinutes === 0 ? 'desactivado' : 'min antes'}</span>
          </Row>
          {pomodoro && (
            <Row label="Sonido del Pomodoro" hint="Alerta al terminar cada ciclo.">
              <Switch label="Sonido del Pomodoro" checked={pomodoro.soundEnabled} onChange={pomodoro.setSoundEnabled} />
            </Row>
          )}
        </Section>

        <Section icon={<User size={16} />} title="Perfil">
          <Row label="Nombre del estudiante" hint="Para los saludos y el historial exportado.">
            <input
              value={nameDraft}
              maxLength={PROFILE_NAME_MAX}
              aria-label="Nombre del estudiante"
              onChange={e => setNameDraft(e.target.value)}
              placeholder="Tu nombre"
              className="w-44 bg-canvas border border-line focus:border-accent rounded-lg px-2 py-1 text-sm text-ink focus:outline-none disabled:opacity-50"
            />
            <button
              className={button}
              disabled={nameDraft.trim() === (snapshot.profileName ?? '')}
              onClick={() => void run(() => api.settings.setProfileName(nameDraft.trim() || null), 'Nombre guardado.')}
            >
              Guardar
            </button>
          </Row>
        </Section>

        <Section icon={<Info size={16} />} title="Acerca de">
          <div className="text-sm text-ink-soft space-y-2">
            <p>
              <strong className="text-ink">YALEH</strong> {version ? `v${version}` : ''} — entorno de estudio para estudiantes del TECBA
              con problemas de concentración.
            </p>
            <p className="text-ink-muted text-xs">
              Proyecto de grado de Mario Víctor Brañez Rodriguez · TECBA, Cochabamba · 2026.
            </p>
            <div className="text-ink-muted text-xs">
              <p className="text-ink-soft font-medium mb-1">Licencias</p>
              <ul className="list-disc pl-5 space-y-0.5">
                <li>
                  IA Local: {LOCAL_AI.displayName}, del {LOCAL_AI.author}, licencia {LOCAL_AI.license} ({LOCAL_AI.licenseUrl}).
                </li>
                <li>llama.cpp y node-llama-cpp (MIT) · Electron, React y Vite (MIT) · Firebase SDK (Apache 2.0).</li>
                <li>PptxGenJS (MIT) · pdf.js (Apache 2.0) · mammoth (BSD-2) · Recharts (MIT).</li>
              </ul>
            </div>
          </div>
        </Section>
      </div>
    </div>
  );
}

