import { BookOpen, CheckCircle2, Cpu, ShieldAlert, Sparkles, Wrench, X } from 'lucide-react';
import { ENGINEERING_GUIDES, type EngineeringGuide } from '../data/engineeringKnowledge';
import type { AssetType } from '../types/scada';
import { AssetPreview3D } from './AssetPreview3D';

function guideKeyToPreview(key: string): { kind: AssetType; preset?: string } | null {
  if (key.includes('gas_cooler')) return { kind: 'condenser', preset: 'gas_cooler_co2' };
  if (key.includes('plate_hx')) return { kind: 'vessel', preset: 'plate_hx' };
  if (key.includes('compressor')) return { kind: 'compressor' };
  if (key.includes('vessel') || key.includes('sep') || key.includes('rec')) return { kind: 'vessel' };
  if (key.includes('condenser')) return { kind: 'condenser' };
  if (key.includes('tunnel')) return { kind: 'tunnel' };
  if (key.includes('chamber')) return { kind: 'chamber' };
  return null;
}

export function EngineeringInfoModal({
  guideKey,
  onSelectGuide,
  onClose
}: {
  guideKey: string | null;
  onSelectGuide: (key: string) => void;
  onClose: () => void;
}) {
  if (!guideKey) return null;
  const guide: EngineeringGuide =
    ENGINEERING_GUIDES[guideKey] ?? ENGINEERING_GUIDES.compressor_nh3;

  const allGuides = Object.values(ENGINEERING_GUIDES);
  const preview = guideKeyToPreview(guide.key);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] rounded-2xl glass-panel shadow-2xl flex flex-col overflow-hidden border border-sky-400/25"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-4 py-3.5 border-b border-slate-700/60 bg-slate-900/70 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/40 text-[10px] font-semibold text-sky-200 uppercase tracking-wider">
                <BookOpen className="w-3 h-3" />
                Guía de Ingeniería · Frío Industrial
              </span>
              {guide.studioPreview && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-[10px] font-semibold text-amber-200">
                  <Sparkles className="w-3 h-3" />
                  Bloque Catálogo Studio
                </span>
              )}
            </div>
            <h2 className="text-base sm:text-lg font-bold text-white mt-1 leading-snug">
              {guide.title}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">{guide.tagline}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Catalog Switcher (Allows browsing active plant components + Studio catalog blocks!) */}
        <div className="px-4 py-2 border-b border-slate-800 bg-slate-950/60 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {allGuides.map((g) => {
            const active = g.key === guide.key;
            return (
              <button
                key={g.key}
                type="button"
                onClick={() => onSelectGuide(g.key)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap border transition-colors ${
                  active
                    ? 'bg-sky-500/25 border-sky-400/50 text-sky-100'
                    : g.studioPreview
                      ? 'bg-amber-950/30 border-amber-500/30 text-amber-200/80 hover:text-amber-100'
                      : 'bg-slate-900/70 border-slate-700/60 text-slate-400 hover:text-slate-200'
                }`}
              >
                {g.studioPreview ? '✦ ' : ''}
                {g.title.split('(')[0].trim()}
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {preview && (
            <AssetPreview3D
              kind={preview.kind}
              catalogPreset={preview.preset}
              heightClass="h-48"
            />
          )}

          {/* Function + Studio Decision Criterion */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-900/70 border border-slate-700/60 p-3">
              <div className="text-[11px] font-semibold text-sky-300 uppercase tracking-wider mb-1">
                Función en el ciclo
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">{guide.summary}</p>
            </div>
            <div className="rounded-xl bg-amber-950/20 border border-amber-500/30 p-3">
              <div className="text-[11px] font-semibold text-amber-300 uppercase tracking-wider mb-1 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                Criterio de diseño (Studio)
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">{guide.whenToUse}</p>
            </div>
          </div>

          {/* Healthy vs Risk Ranges Table */}
          <div className="rounded-xl bg-slate-900/70 border border-slate-700/60 overflow-hidden">
            <div className="px-3 py-2 bg-slate-900/90 border-b border-slate-800 text-[11px] font-semibold text-slate-200 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              Rangos operativos sanos vs. alerta
            </div>
            <div className="divide-y divide-slate-800/80">
              {guide.healthyRanges.map((r) => (
                <div key={r.metric} className="px-3 py-2 grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-center text-xs">
                  <div className="sm:col-span-3 font-semibold text-white">{r.metric}</div>
                  <div className="sm:col-span-2 font-mono text-emerald-300">{r.normal}</div>
                  <div className="sm:col-span-2 font-mono text-amber-300">{r.warning}</div>
                  <div className="sm:col-span-5 text-[11px] text-slate-400">{r.note}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Alarm Playbook + Standards & PLC Tags */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-900/70 border border-slate-700/60 p-3 space-y-2">
              <div className="text-[11px] font-semibold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5" />
                Actuación ante alarma / mantenimiento
              </div>
              <ul className="space-y-1.5 text-xs text-slate-200">
                {guide.alarmPlaybook.map((step, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 shrink-0">
                      {i + 1}
                    </span>
                    <span className="leading-snug">{step}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <div className="rounded-xl bg-slate-900/70 border border-slate-700/60 p-3">
                <div className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5 mb-2">
                  <ShieldAlert className="w-3.5 h-3.5 text-sky-400" />
                  Normativa aplicable
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {guide.standards.map((st) => (
                    <span
                      key={st}
                      className="px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-[11px] text-slate-200"
                    >
                      {st}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-slate-900/70 border border-slate-700/60 p-3">
                <div className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5 mb-2">
                  <Cpu className="w-3.5 h-3.5 text-emerald-400" />
                  Señales PLC / OPC-UA estándar
                </div>
                <div className="flex flex-wrap gap-1">
                  {guide.plcTags.map((tag) => (
                    <code
                      key={tag}
                      className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700/80 font-mono text-[10px] text-sky-300"
                    >
                      {tag}
                    </code>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
