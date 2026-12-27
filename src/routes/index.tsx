import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Clock,
  Ruler,
  Shield,
  Stethoscope,
  Lightbulb,
  Scale,
  Save,
  X,
  Check,
  RotateCw,
  ChevronDown,
} from "lucide-react";
import { AppShell } from "@/components/alara/AppShell";
import {
  OperatingRoom,
  distanceOf,
  patientSideOf,
  placeAt,
  SOURCE,
  type Pos,
} from "@/components/alara/OperatingRoom";
import {
  APRONS,
  PROCEDURES,
  PROFESSIONALS,
  RISK_LABEL,
  MAX_OBLIQUE,
  MAX_CC,
  angulationFactor,
  angulationLabel,
  CHEST_XRAY_USV,
  PT_BACKGROUND_USV_DAY,
  MODEL_VERSION,
  computeDose,
  fmt,
  riskLevel,
  type ApronId,
  type ProcedureId,
  type ProfessionalId,
} from "@/lib/alara/physics";
import { saveRecord, loadHistory, type SessionRecord } from "@/lib/alara/history";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ALARA — Simulador de Proteção Radiológica no Bloco Operatório" },
      {
        name: "description",
        content:
          "Simule tempo, distância e blindagem e veja a exposição simulada em tempo real no bloco operatório.",
      },
      { property: "og:title", content: "ALARA — Simulador de Proteção Radiológica" },
      {
        property: "og:description",
        content: "Simulador educativo de dose de radiação dispersa em fluoroscopia.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Simulator,
});

const initialPos: Record<ProfessionalId, Pos> = {
  tech: { x: SOURCE.x - 90, y: SOURCE.y + 78 },
  surgeon: { x: SOURCE.x, y: SOURCE.y + 60 },
  anesthetist: { x: SOURCE.x - 120, y: SOURCE.y - 42 },
  nurse: { x: SOURCE.x + 90, y: SOURCE.y - 78 },
};

const riskText = { safe: "text-safe", warn: "text-warn", danger: "text-danger" };
const riskBg = { safe: "bg-safe", warn: "bg-warn", danger: "bg-danger" };

function Simulator() {
  const [procedure, setProcedure] = useState<ProcedureId>("pain");
  const [minutes, setMinutes] = useState(2);
  const allIds = Object.keys(PROFESSIONALS) as ProfessionalId[];
  const [aprons, setAprons] = useState<Record<ProfessionalId, ApronId>>(
    () => Object.fromEntries(allIds.map((i) => [i, "none"])) as Record<ProfessionalId, ApronId>,
  );
  const [tgs, setTgs] = useState<Record<ProfessionalId, boolean>>(
    () => Object.fromEntries(allIds.map((i) => [i, false])) as Record<ProfessionalId, boolean>,
  );
  const [positions, setPositions] = useState(initialPos);
  const [selected, setSelected] = useState<ProfessionalId>("tech");
  const [showIcrp, setShowIcrp] = useState(false);
  const [saved, setSaved] = useState(false);
  const [active, setActive] = useState<ProfessionalId[]>(allIds);
  const [oblique, setOblique] = useState(0);
  const [cc, setCc] = useState(0);
  const [perShift, setPerShift] = useState(6);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const toggleActive = (id: ProfessionalId) => {
    setActive((a) => {
      if (a.includes(id)) {
        if (a.length === 1) return a;
        const next = a.filter((x) => x !== id);
        if (id === selected) setSelected(next[0]!);
        return next;
      }
      return allIds.filter((x) => x === id || a.includes(x));
    });
  };
  const [history, setHistory] = useState<SessionRecord[]>([]);
  useEffect(() => {
    setHistory(loadHistory());
  }, []);

  const apron = aprons[selected];
  const thyroidGlasses = tgs[selected];
  const setApron = (a: ApronId) => setAprons((s) => ({ ...s, [selected]: a }));
  const setTG = (v: boolean) => setTgs((s) => ({ ...s, [selected]: v }));
  const distance = distanceOf(positions[selected]);
  const setDistance = (m: number) =>
    setPositions((p) => ({ ...p, [selected]: placeAt(p[selected], m) }));

  const doses = useMemo(() => {
    const out = {} as Record<ProfessionalId, number>;
    (Object.keys(PROFESSIONALS) as ProfessionalId[]).forEach((id) => {
      const d = distanceOf(positions[id]);
      out[id] = computeDose({
        procedure,
        minutes,
        apron: aprons[id],
        thyroidGlasses: tgs[id],
        distance: d,
        patientSide: patientSideOf(positions[id]),
        oblique,
        cc,
      }).dose;
    });
    return out;
  }, [procedure, minutes, aprons, tgs, positions, oblique, cc]);

  const patientSide = patientSideOf(positions[selected]);
  const angleFactor = angulationFactor(oblique, cc, patientSide);
  const sideText =
    Math.abs(patientSide) < 0.35
      ? "Topo da mesa"
      : patientSide > 0
        ? "Lado direito do doente"
        : "Lado esquerdo do doente";
  const result = computeDose({
    procedure,
    minutes,
    apron,
    thyroidGlasses,
    distance,
    patientSide,
    oblique,
    cc,
  });
  const level = riskLevel(result.dose);

  // Insight tracking: compare against last "committed" state
  const prev = useRef({
    sel: selected,
    distance,
    minutes,
    apron,
    thyroidGlasses,
    procedure,
    oblique,
    cc,
    dose: result.dose,
  });
  const [insight, setInsight] = useState<string>(
    "Ajuste os parâmetros ou arraste os profissionais para ver o impacto na dose.",
  );
  useEffect(() => {
    const t = setTimeout(() => {
      const p = prev.current;
      const d = result.dose;
      if (p.sel !== selected) {
        prev.current = {
          sel: selected,
          distance,
          minutes,
          apron,
          thyroidGlasses,
          procedure,
          oblique,
          cc,
          dose: d,
        };
        return;
      }
      if (Math.abs(d - p.dose) < 1e-6) return;
      const pct = Math.abs((1 - d / p.dose) * 100);
      const dir = d < p.dose ? "reduziu" : "aumentou";
      let msg = "";
      if (Math.abs(p.distance - distance) > 0.05) {
        msg = `Mudar a distância de ${p.distance.toFixed(1)} m para ${distance.toFixed(1)} m ${dir} a sua dose em ${pct.toFixed(0)}% (inclui o efeito da posição).`;
      } else if (p.oblique !== oblique || p.cc !== cc) {
        msg = `Mudar a angulação para ${angulationLabel(oblique, cc)} ${dir} a sua dose em ${pct.toFixed(0)}% nesta posição.`;
      } else if (p.minutes !== minutes) {
        msg = `Alterar o tempo de ${p.minutes.toFixed(1)} para ${minutes.toFixed(1)} min ${dir} a dose em ${pct.toFixed(0)}%. A dose é diretamente proporcional ao tempo.`;
      } else if (p.apron !== apron || p.thyroidGlasses !== thyroidGlasses) {
        msg = `A alteração da blindagem ${dir} a dose em ${pct.toFixed(0)}%. Atenuação ilustrativa do avental: ${(result.attenuation * 100).toFixed(1)}%.`;
      } else if (p.procedure !== procedure) {
        msg = `O procedimento selecionado tem taxa de dose base de ${PROCEDURES[procedure].baseRate} µSv/min (cenário ilustrativo) — a dose ${dir} ${pct.toFixed(0)}%.`;
      }
      if (msg) setInsight(msg);
      prev.current = {
        sel: selected,
        distance,
        minutes,
        apron,
        thyroidGlasses,
        procedure,
        oblique,
        cc,
        dose: d,
      };
    }, 450);
    return () => clearTimeout(t);
  }, [
    distance,
    minutes,
    apron,
    thyroidGlasses,
    procedure,
    oblique,
    cc,
    result.dose,
    result.attenuation,
    selected,
  ]);

  const save = () => {
    const stored = saveRecord({
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      professional: PROFESSIONALS[selected].label,
      procedure,
      minutes,
      apron,
      thyroidGlasses,
      distance,
      patientSide,
      oblique,
      cc,
      modelVersion: MODEL_VERSION,
      dose: result.dose,
    });
    if (!stored) {
      setInsight("Não foi possível guardar o cenário no navegador.");
      return;
    }
    setHistory(loadHistory());
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const year = new Date().getFullYear();
  const yearRecords = history.filter(
    (r) =>
      r.modelVersion === MODEL_VERSION &&
      r.professional === PROFESSIONALS[selected].label &&
      new Date(r.at).getFullYear() === year,
  );
  const accumulated = yearRecords.reduce((a, r) => a + r.dose, 0);
  const shiftDose = result.dose * perShift;

  const gaugePct = Math.min(100, (result.dose / 40) * 100);

  return (
    <AppShell>
      <div className="grid grid-cols-1 items-stretch gap-4 @4xl:grid-cols-[1.1fr_1fr]">
        <section className="panel min-w-0 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h1 className="text-base font-semibold">Planta do Bloco Operatório</h1>
            <span className="text-xs text-muted-foreground">Arraste os profissionais</span>
          </div>
          <OperatingRoom
            positions={positions}
            doses={doses}
            selected={selected}
            intensity={Math.min(
              1,
              (PROCEDURES[procedure].baseRate / 15) * Math.min(1, minutes / 4),
            )}
            onSelect={setSelected}
            onMove={(id, p) => setPositions((s) => ({ ...s, [id]: p }))}
            active={active}
            oblique={oblique}
            cc={cc}
            angleLabel={angulationLabel(oblique, cc)}
          />
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
            <span className="text-muted-foreground">Profissionais em sala:</span>
            {allIds.map((id) => (
              <label key={id} className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  className="accent-primary"
                  checked={active.includes(id)}
                  onChange={() => toggleActive(id)}
                />
                {PROFESSIONALS[id].label}
              </label>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 @xl:grid-cols-4">
            {active.map((id) => (
              <button
                key={id}
                onClick={() => setSelected(id)}
                className={`rounded-md border p-2 text-left text-xs transition ${id === selected ? "border-primary bg-accent" : "hover:bg-muted"}`}
              >
                <div className="font-medium">{PROFESSIONALS[id].label}</div>
                <div className="text-[10px] text-muted-foreground">
                  {APRONS[aprons[id]].mmPb ? `${APRONS[aprons[id]].mmPb} mm Pb` : "Sem avental"}
                  {tgs[id] ? " + tiroide" : ""}
                </div>
                <div className={`font-mono ${riskText[riskLevel(doses[id])]}`}>
                  {fmt(doses[id])} µSv
                </div>
              </button>
            ))}
          </div>

          <div className="panel mt-3 p-4">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setBudgetOpen((v) => !v)}
                aria-expanded={budgetOpen}
                className="flex min-w-0 flex-1 items-center gap-2 rounded-md py-1 text-left"
              >
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-primary transition-transform duration-200 ${budgetOpen ? "" : "-rotate-90"}`}
                />
                <span className="truncate text-xs font-semibold uppercase tracking-wider">
                  Cenários guardados {year} · {PROFESSIONALS[selected].label}
                </span>
              </button>
              <button
                onClick={save}
                className="flex shrink-0 items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground hover:opacity-90"
              >
                {saved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}{" "}
                {saved ? "Guardado" : "Registar"}
              </button>
            </div>
            {budgetOpen && (
              <div className="mt-3 animate-in fade-in border-t pt-3">
                <div className="flex items-baseline justify-between">
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">
                    Soma de cenários guardados
                  </div>
                  <div className="font-mono text-xs text-muted-foreground">
                    {yearRecords.length} sessões
                  </div>
                </div>
                <div className="mt-1 flex items-end gap-2">
                  <span className="font-mono text-2xl font-semibold">
                    {fmt(accumulated / 1000, 3)}
                  </span>
                  <span className="mb-0.5 text-sm text-muted-foreground">mSv simulados</span>
                </div>
                <div className="mt-3 space-y-3">
                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-medium">Esta simulação</span>
                      <span className="font-mono">+{fmt(result.dose)} µSv</span>
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Comparação numérica ilustrativa, não dosimetria.
                    </p>
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                      <label className="flex items-center gap-1.5 font-medium">
                        Turno completo
                        <input
                          type="number"
                          min={1}
                          max={40}
                          value={perShift}
                          onChange={(e) =>
                            setPerShift(Math.max(1, Math.min(40, +e.target.value || 1)))
                          }
                          className="w-14 rounded border bg-card px-1.5 py-0.5 font-mono"
                        />
                        procedimentos
                      </label>
                      <span className="font-mono">+{fmt(shiftDose)} µSv</span>
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Projeção hipotética, não autorização de exposição.
                    </p>
                  </div>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  20 mSv é um limite legal de dose efetiva, não um orçamento disponível. A soma de
                  cenários não representa dose pessoal. Otimize sempre a exposição.
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="flex min-w-0 flex-col gap-4 @4xl:gap-2">
          <div className="panel p-5 @4xl:p-3">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">
              Exposição simulada · {PROFESSIONALS[selected].label}
            </div>
            <div className="mt-1 flex items-end gap-2">
              <span
                className={`font-mono text-5xl font-semibold transition-colors @4xl:text-4xl ${riskText[level]}`}
              >
                {fmt(result.dose)}
              </span>
              <span className="mb-1 text-lg text-muted-foreground @4xl:mb-0.5 @4xl:text-base">
                µSv
              </span>
            </div>
            <div className="mt-4 h-3 overflow-hidden rounded-full bg-muted @4xl:mt-2 @4xl:h-2">
              <div
                className={`h-full rounded-full transition-all duration-500 ${riskBg[level]}`}
                style={{ width: `${gaugePct}%` }}
              />
            </div>
            <div className="mt-1 flex justify-between font-mono text-[10px] text-muted-foreground">
              <span>0</span>
              <span>5</span>
              <span>20</span>
              <span>40+ µSv</span>
            </div>
            <div className={`mt-3 text-sm font-medium @4xl:mt-2 @4xl:text-xs ${riskText[level]}`}>
              ● {RISK_LABEL[level]}
            </div>
            <div className="mt-1 text-xs text-muted-foreground @4xl:text-[11px]">
              Posição: <span className="font-medium text-foreground">{sideText}</span>
              {` — fator de angulação ×${angleFactor.toFixed(2).replace(".", ",")}.`}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs @4xl:mt-2">
              <Stat label="Taxa a 1 m" value={`${fmt(result.baseRate, 1)} µSv/min`} />
              <Stat label="Sem blindagem" value={`${fmt(result.unshielded, 1)} µSv`} />
              <Stat
                label="Atenuação do avental"
                value={`${(result.attenuation * 100).toFixed(1)}%`}
              />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Modelo pedagógico não calibrado; não representa dose efetiva ou pessoal. Cores e taxas
              são ilustrativas. Tiroide e óculos protegem órgãos específicos, sem redução global
              quantificada.
            </p>
            <div className="mt-4 @4xl:mt-2">
              <button
                onClick={() => setShowIcrp(true)}
                className="flex w-full items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted @4xl:py-1.5 @4xl:text-xs"
              >
                <Scale className="h-4 w-4" /> Referências educativas
              </button>
            </div>
          </div>

          <div className="panel flex gap-3 p-4 @4xl:gap-2 @4xl:p-2.5">
            <Lightbulb className="h-5 w-5 shrink-0 text-warn @4xl:h-4 @4xl:w-4" />
            <p key={insight} className="text-sm animate-in fade-in @4xl:text-xs">
              {insight}
            </p>
          </div>

          <div className="panel space-y-5 p-5 @4xl:flex @4xl:flex-1 @4xl:flex-col @4xl:justify-between @4xl:space-y-0 @4xl:p-3">
            <Field icon={Stethoscope} label="Procedimento de referência">
              <select
                value={procedure}
                onChange={(e) => setProcedure(e.target.value as ProcedureId)}
                className="w-full rounded-md border bg-card px-3 py-2 text-sm @4xl:px-2 @4xl:py-1 @4xl:text-xs"
              >
                {Object.entries(PROCEDURES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label} — {v.baseRate} µSv/min (cenário ilustrativo)
                  </option>
                ))}
              </select>
            </Field>
            <Field icon={Clock} label="Tempo de fluoroscopia" value={`${minutes.toFixed(1)} min`}>
              <input
                type="range"
                min={0.1}
                max={10}
                step={0.1}
                value={minutes}
                onChange={(e) => setMinutes(+e.target.value)}
                className="w-full @4xl:h-3"
              />
            </Field>
            <Field
              icon={RotateCw}
              label="Angulação do arco em C"
              value={`×${angleFactor.toFixed(2)}`}
            >
              <div className="flex justify-between text-[11px] text-muted-foreground @4xl:text-[10px]">
                <span>RAO {MAX_OBLIQUE}°</span>
                <span className="font-mono text-foreground">
                  {oblique === 0 ? "PA 0°" : `${oblique > 0 ? "LAO" : "RAO"} ${Math.abs(oblique)}°`}
                </span>
                <span>LAO {MAX_OBLIQUE}°</span>
              </div>
              <input
                type="range"
                min={-MAX_OBLIQUE}
                max={MAX_OBLIQUE}
                step={10}
                value={oblique}
                onChange={(e) => setOblique(+e.target.value)}
                className="w-full @4xl:h-3"
              />
              <div className="mt-1 flex justify-between text-[11px] text-muted-foreground @4xl:mt-0.5 @4xl:text-[10px]">
                <span>Caudal {MAX_CC}°</span>
                <span className="font-mono text-foreground">
                  {cc === 0 ? "0°" : `${cc > 0 ? "Cranial" : "Caudal"} ${Math.abs(cc)}°`}
                </span>
                <span>Cranial {MAX_CC}°</span>
              </div>
              <input
                type="range"
                min={-MAX_CC}
                max={MAX_CC}
                step={5}
                value={cc}
                onChange={(e) => setCc(+e.target.value)}
                className="w-full @4xl:h-3"
              />
              <p className="mt-1 text-[11px] text-muted-foreground @4xl:mt-0.5 @4xl:text-[10px] @4xl:leading-tight">
                Fonte: Kuon et al., JACC 2004 (operador à direita do doente): ×10,6 em LAO 100°,
                ×2,4 em RAO 100°, ×2,5 a 30° crânio-caudal, mínimo perto de RAO 20°. Lado esquerdo
                por simetria; interpolação e combinação ilustrativas, não validadas.
              </p>
            </Field>
            <Field icon={Ruler} label="Distância à fonte" value={`${distance.toFixed(2)} m`}>
              <input
                type="range"
                min={0.5}
                max={5}
                step={0.05}
                value={distance}
                onChange={(e) => setDistance(+e.target.value)}
                className="w-full @4xl:h-3"
              />
            </Field>
            <Field icon={Shield} label="Blindagem / EPIs">
              <div className="grid gap-2 @4xl:gap-1">
                {(Object.keys(APRONS) as ApronId[]).map((k) => (
                  <label
                    key={k}
                    className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm @4xl:px-2 @4xl:py-1 @4xl:text-xs ${apron === k ? "border-primary bg-accent" : ""}`}
                  >
                    <input
                      type="radio"
                      checked={apron === k}
                      onChange={() => setApron(k)}
                      className="accent-primary"
                    />
                    {APRONS[k].label}
                    <span className="ml-auto font-mono text-xs text-muted-foreground @4xl:text-[10px]">
                      {((1 - Math.exp(-8 * APRONS[k].mmPb)) * 100).toFixed(0)}%
                    </span>
                  </label>
                ))}
                <label
                  className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm @4xl:px-2 @4xl:py-1 @4xl:text-xs ${thyroidGlasses ? "border-primary bg-accent" : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={thyroidGlasses}
                    onChange={(e) => setTG(e.target.checked)}
                    className="accent-primary"
                  />
                  Protetor de tiroide + óculos plumbo-vidro
                  <span className="ml-auto font-mono text-xs text-muted-foreground @4xl:text-[10px]">
                    Proteção localizada; não quantificada
                  </span>
                </label>
              </div>
            </Field>
          </div>
        </section>
      </div>

      {showIcrp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 animate-in fade-in"
          onClick={() => setShowIcrp(false)}
        >
          <div className="panel w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Referências educativas</h2>
              <button onClick={() => setShowIcrp(false)} aria-label="Fechar">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Dose desta simulação ({PROFESSIONALS[selected].label}):{" "}
              <b className="font-mono text-foreground">{fmt(result.dose)} µSv</b>
            </p>
            <div className="mt-4 space-y-4 text-sm">
              <div>
                <div className="font-medium">1. Limite anual Trabalhadores Expostos</div>
                <Row k="Limite legal de dose efetiva" v="20 mSv/ano" />
              </div>
              <div>
                <div className="font-medium">2. Raio-X de Tórax PA</div>
                <Row k="Valor típico ilustrativo" v={`${CHEST_XRAY_USV} µSv`} />
              </div>
              <div>
                <div className="font-medium">3. Radiação natural (cenário ilustrativo)</div>
                <Row k="Valor ilustrativo diário" v={`${fmt(PT_BACKGROUND_USV_DAY)} µSv/dia`} />
              </div>
            </div>
            <p className="mt-3 text-[11px] text-muted-foreground">
              Valores de referência: limite anual de 20 mSv para Trabalhadores Expostos (Dec. Lei
              n.º 108/2018); raio-X tórax PA ≈ 0,02 mSv; cenário ilustrativo de fundo natural de 3
              mSv/ano (~8,2 µSv/dia). As grandezas não são necessariamente equivalentes; não
              interpretar como risco ou dose efetiva.
            </p>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-muted p-2 @4xl:p-1">
      <div className="text-muted-foreground @4xl:text-[10px]">{label}</div>
      <div className="font-mono font-medium">{value}</div>
    </div>
  );
}
function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between border-b pb-1">
      <span className="text-muted-foreground">{k}</span>
      <span className="font-mono">{v}</span>
    </div>
  );
}
function Field({
  icon: Icon,
  label,
  value,
  children,
}: {
  icon: typeof Clock;
  label: string;
  value?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-2 text-sm font-medium @4xl:mb-1 @4xl:text-[13px]">
        <Icon className="h-4 w-4 text-primary" /> {label}
        {value && <span className="ml-auto font-mono text-primary">{value}</span>}
      </div>
      {children}
    </div>
  );
}
